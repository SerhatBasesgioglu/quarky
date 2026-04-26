import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { ConceptStage } from '@models/concept.model';
import { LearnerProgressStatus } from './learner-progress.service';

cytoscape.use(dagre);

@Component({
  selector: 'app-concept-graph',
  imports: [CommonModule],
  templateUrl: './concept-graph.component.html',
  styleUrl: './concept-graph.component.css',
})
export class ConceptGraphComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() stages: ConceptStage[] = [];
  @Input() selectedStageId: number | null = null;
  @Input() progressByStageId: Record<number, LearnerProgressStatus> = {};
  @Input() viewMode: 'full' | 'journey' | 'direct' = 'full';

  @Output() stageSelected = new EventEmitter<number>();
  @Output() focusCleared = new EventEmitter<void>();

  @ViewChild('graphContainer') private graphContainer?: ElementRef<HTMLDivElement>;

  private graph?: Core;
  private resizeObserver?: ResizeObserver;
  private hasFitGraph = false;

  ngAfterViewInit() {
    this.initializeGraph();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (!this.graph) {
      return;
    }

    if (changes['viewMode']) {
      this.renderGraph(false);
      return;
    }

    if (changes['stages'] || changes['progressByStageId']) {
      const shouldPreserveViewport = this.hasFitGraph;
      this.renderGraph(shouldPreserveViewport);
      return;
    }

    if (changes['selectedStageId']) {
      this.updateSelection();
    }
  }

  ngOnDestroy() {
    this.resizeObserver?.disconnect();
    this.graph?.destroy();
  }

  private initializeGraph() {
    if (!this.graphContainer) {
      return;
    }

    this.graph = cytoscape({
      container: this.graphContainer.nativeElement,
      elements: [],
      minZoom: 0.2,
      maxZoom: 2,
      wheelSensitivity: 1.45,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': '#1f2937',
            color: '#f8fafc',
            'text-wrap': 'wrap',
            'text-max-width': '100px',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-size': '10px',
            'font-weight': 600,
            'text-outline-width': 0,
            'border-width': 2,
            'border-color': '#475569',
            width: '108px',
            height: '48px',
            padding: '6px',
            shape: 'round-rectangle',
            opacity: 1,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': '#475569',
            'target-arrow-color': '#475569',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            opacity: 0.75,
          },
        },
        {
          selector: '.is-dimmed',
          style: {
            opacity: 0.18,
          },
        },
        {
          selector: '.is-ancestor-node',
          style: {
            'border-color': '#7dd3fc',
            'border-width': 3,
          },
        },
        {
          selector: '.is-descendant-node',
          style: {
            'border-color': '#fdba74',
            'border-width': 3,
          },
        },
        {
          selector: '.status-not-started',
          style: {
            'background-color': '#0f172a',
            'border-color': '#334155',
            color: '#cbd5e1',
          },
        },
        {
          selector: '.status-in-progress',
          style: {
            'background-color': '#422006',
            'border-color': '#f59e0b',
            color: '#fde68a',
          },
        },
        {
          selector: '.status-done',
          style: {
            'background-color': '#052e16',
            'border-color': '#10b981',
            color: '#a7f3d0',
          },
        },
        {
          selector: '.is-selected',
          style: {
            'border-color': '#7c3aed',
            'border-width': 4,
            'overlay-color': '#7c3aed',
            'overlay-opacity': 0.08,
          },
        },
        {
          selector: '.is-parent-node',
          style: {
            'border-color': '#38bdf8',
            'border-width': 4,
          },
        },
        {
          selector: '.is-child-node',
          style: {
            'border-color': '#f97316',
            'border-width': 4,
          },
        },
        {
          selector: '.is-parent-edge',
          style: {
            width: 4,
            'line-color': '#38bdf8',
            'target-arrow-color': '#38bdf8',
          },
        },
        {
          selector: '.is-child-edge',
          style: {
            width: 4,
            'line-color': '#f97316',
            'target-arrow-color': '#f97316',
          },
        },
        {
          selector: '.is-ancestor-edge',
          style: {
            width: 3,
            'line-color': '#7dd3fc',
            'target-arrow-color': '#7dd3fc',
          },
        },
        {
          selector: '.is-descendant-edge',
          style: {
            width: 3,
            'line-color': '#fdba74',
            'target-arrow-color': '#fdba74',
          },
        },
        {
          selector: '.concept-parent',
          style: {
            'background-color': 'rgba(30, 58, 95, 0.4)',
            'border-width': 2,
            'border-color': '#3b82f6',
            'border-style': 'dashed',
            'text-valign': 'top',
            'text-halign': 'center',
            'font-size': '14px',
            'font-weight': 700,
            'color': '#bfdbfe',
            'text-margin-y': -8,
            'text-background-color': '#1e3a5f',
            'text-background-opacity': 0.9,
            'text-background-padding': '4px',
          },
        },
      ],
      layout: this.buildLayoutOptions(),
    });

    this.graph.on('tap', 'node', event => {
      const stageId = Number(event.target.data('id'));
      if (!Number.isNaN(stageId)) {
        this.stageSelected.emit(stageId);
      }
    });

    this.graph.on('tap', event => {
      if (event.target === this.graph) {
        this.focusCleared.emit();
      }
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.graph?.resize();
    });
    this.resizeObserver.observe(this.graphContainer.nativeElement);

    this.renderGraph(false);
  }

  private renderGraph(preserveViewport: boolean) {
    if (!this.graph) {
      return;
    }

    const viewport = preserveViewport
      ? {
          zoom: this.graph.zoom(),
          pan: this.graph.pan(),
        }
      : null;

    this.graph.elements().remove();
    this.graph.add(this.buildElements());

    this.graph.layout(this.buildLayoutOptions()).run();

    this.updateSelection();

    if (viewport) {
      this.graph.zoom(viewport.zoom);
      this.graph.pan(viewport.pan);
      return;
    }

    this.graph.fit(this.graph.elements(), 8);
    this.hasFitGraph = true;
  }

  private updateSelection() {
    if (!this.graph) {
      return;
    }

    this.graph.nodes().removeClass('is-selected');
    this.graph.nodes().removeClass('is-parent-node');
    this.graph.nodes().removeClass('is-child-node');
    this.graph.nodes().removeClass('is-ancestor-node');
    this.graph.nodes().removeClass('is-descendant-node');
    this.graph.nodes().removeClass('is-dimmed');
    this.graph.edges().removeClass('is-parent-edge');
    this.graph.edges().removeClass('is-child-edge');
    this.graph.edges().removeClass('is-ancestor-edge');
    this.graph.edges().removeClass('is-descendant-edge');
    this.graph.edges().removeClass('is-dimmed');

    if (this.selectedStageId === null) {
      return;
    }

    const selectedNode = this.graph.getElementById(this.selectedStageId.toString());
    if (selectedNode.empty()) {
      return;
    }

    selectedNode.addClass('is-selected');

    const parentEdges = selectedNode.incomers('edge');
    const parentNodes = parentEdges.sources();
    parentEdges.addClass('is-parent-edge');
    parentNodes.addClass('is-parent-node');

    const childEdges = selectedNode.outgoers('edge');
    const childNodes = childEdges.targets();
    childEdges.addClass('is-child-edge');
    childNodes.addClass('is-child-node');

const fullParentTrail = selectedNode.predecessors();
    const fullChildTrail = selectedNode.successors();
    fullParentTrail.nodes().addClass('is-ancestor-node');
    fullParentTrail.edges().addClass('is-ancestor-edge');
fullChildTrail.nodes().addClass('is-descendant-node');
    fullChildTrail.edges().addClass('is-descendant-edge');
  }

  private buildElements(): ElementDefinition[] {
    const visibleStages = this.getVisibleStages();
    const visibleStageIds = new Set(visibleStages.map(stage => stage.id));
    const conceptIds = new Set(visibleStages.map(stage => stage.conceptId));

    const conceptIdToName = visibleStages.reduce<Record<number, string>>((acc, stage) => {
      acc[stage.conceptId] = stage.conceptName;
      return acc;
    }, {});

    const conceptNodes = Array.from(conceptIds).map(conceptId => ({
      data: {
        id: `concept-${conceptId}`,
        label: conceptIdToName[conceptId] || `Concept ${conceptId}`,
      },
      classes: 'concept-parent',
    }));

    const stageNodes = visibleStages.map(stage => ({
      data: {
        id: stage.id.toString(),
        parent: `concept-${stage.conceptId}`,
        label: stage.name,
      },
      classes: this.getNodeClasses(stage.id),
    }));

    const edges = visibleStages.flatMap(stage =>
      stage.dependencies
        .filter(dependency => visibleStageIds.has(dependency.id) && this.shouldShowEdge(stage.id, dependency.id))
        .map(dependency => ({
          data: {
            id: `${dependency.id}-${stage.id}`,
            source: dependency.id.toString(),
            target: stage.id.toString(),
          },
        })),
    );

    return [...conceptNodes, ...stageNodes, ...edges];
  }

  private getVisibleStages(): ConceptStage[] {
    if (this.selectedStageId === null) {
      return this.stages;
    }

    if (this.viewMode === 'full') {
      return this.stages;
    }

    const visibleIds = this.getJourneyStageIds();
    if (visibleIds.size === 0) {
      return this.stages;
    }

    return this.stages.filter(stage => visibleIds.has(stage.id));
  }

  private shouldShowEdge(stageId: number, dependencyId: number): boolean {
    if (this.selectedStageId === null) {
      return true;
    }

    if (this.viewMode === 'full') {
      return true;
    }

    const journeyIds = this.getJourneyStageIds();
    if (!journeyIds.has(stageId) || !journeyIds.has(dependencyId)) {
      return false;
    }

    if (this.viewMode === 'direct') {
      return stageId === this.selectedStageId || dependencyId === this.selectedStageId;
    }

    return true;
  }

  private getNodeClasses(stageId: number): string {
    const status = this.progressByStageId[stageId] ?? 'not_started';
    switch (status) {
      case 'done':
        return 'status-done';
      case 'in_progress':
        return 'status-in-progress';
      default:
        return 'status-not-started';
    }
  }

  private buildLayoutOptions() {
    return {
      name: 'dagre',
      rankDir: 'BT',
      nodeSep: 18,
      rankSep: 44,
      edgeSep: 6,
      animate: false,
    } as const;
  }

  private getJourneyStageIds(): Set<number> {
    if (this.selectedStageId === null) {
      return new Set();
    }

    const selectedStage = this.stages.find(stage => stage.id === this.selectedStageId);
    if (!selectedStage) {
      return new Set();
    }

    if (this.viewMode === 'direct') {
      const visibleIds = new Set<number>([selectedStage.id]);

      selectedStage.dependencies.forEach(dependency => {
        visibleIds.add(dependency.id);
      });

      this.stages
        .filter(stage => stage.dependencies.some(dependency => dependency.id === selectedStage.id))
        .forEach(stage => {
          visibleIds.add(stage.id);
        });

      return visibleIds;
    }

    if (!this.graph) {
      return new Set([selectedStage.id]);
    }

    const selectedNode = this.graph.getElementById(this.selectedStageId.toString());
    if (selectedNode.empty()) {
      return new Set([selectedStage.id]);
    }

    const journeyNodes = selectedNode
      .union(selectedNode.predecessors().nodes())
      .union(selectedNode.successors().nodes());

    return new Set(journeyNodes.map(node => Number(node.id())));
  }
}
