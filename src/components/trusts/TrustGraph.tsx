'use client';
import * as React from 'react';
import CytoscapeComponent from 'react-cytoscapejs';
import type { Core, ElementDefinition, StylesheetStyle } from 'cytoscape';
import type { TrustView } from '@/api/types';
import { BUREAU_SHORT, BUREAU_SOLID, bureauKind } from '@/lib/constants';

/**
 * L3 graph: the trust in the centre, its colleges around it, and each college's open cases around the college,
 * coloured by bureau. It shows at a glance what no single bureau can see: one management behind cases spread
 * across several desks.
 */
const stylesheet: StylesheetStyle[] = [
  {
    selector: 'node.trust',
    style: {
      'background-color': '#8a6a2f', shape: 'round-rectangle', width: 'label', height: 'label', padding: '16px',
      label: 'data(label)', color: '#fffdf8', 'font-size': 12, 'font-weight': 'bold', 'text-wrap': 'wrap', 'text-max-width': '180px',
      'text-valign': 'center', 'text-halign': 'center', 'border-width': 3, 'border-color': '#e9d9b6',
    },
  },
  {
    selector: 'node.college',
    style: {
      'background-color': '#1b1f3b', shape: 'round-rectangle', width: 'label', height: 'label', padding: '10px',
      label: 'data(label)', color: '#fbf8f1', 'font-size': 10, 'font-weight': 'bold', 'text-wrap': 'wrap', 'text-max-width': '140px',
      'text-valign': 'center', 'text-halign': 'center', 'border-width': 2, 'border-color': '#26307a',
    },
  },
  { selector: 'node.college.quiet', style: { 'background-color': '#d8d2c2', color: '#1b1f3b', 'border-color': '#e7e1d2' } },
  {
    selector: 'node.case',
    style: {
      'background-color': 'data(color)', shape: 'ellipse', width: 54, height: 54,
      label: 'data(label)', color: '#fff', 'font-size': 8.5, 'font-weight': 'bold', 'text-wrap': 'wrap', 'text-max-width': '52px',
      'text-valign': 'center', 'text-halign': 'center', 'border-width': 2, 'border-color': '#ffffff',
    },
  },
  { selector: 'node.case.overdue', style: { 'border-width': 4, 'border-color': '#b42318' } },
  { selector: 'node.case.locked', style: { opacity: 0.8, 'border-style': 'dashed' } },
  { selector: 'edge.own', style: { width: 3, 'line-color': '#c9b183', 'curve-style': 'straight' } },
  { selector: 'edge.case', style: { width: 1.5, 'line-color': '#d9d2c1', 'curve-style': 'straight' } },
];

export default function TrustGraph({ trust, onSelectCase, onSelectCollege, height = 480 }: {
  trust: TrustView;
  onSelectCase?: (caseId: string) => void;
  onSelectCollege?: (aicteId: string) => void;
  height?: number;
}) {
  const cyRef = React.useRef<Core | null>(null);
  const elements = React.useMemo<ElementDefinition[]>(() => {
    const els: ElementDefinition[] = [
      { data: { id: 'trust', label: `${trust.name}\nChair: ${trust.chairman}` }, position: { x: 0, y: 0 }, classes: 'trust', selectable: false },
    ];
    const n = trust.colleges.length;
    const R = n <= 2 ? 230 : 260;
    trust.colleges.forEach((col, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const cx = Math.cos(a) * R * 1.3;
      const cy = Math.sin(a) * R;
      const id = `col-${col.aicteId}`;
      els.push({ data: { id, label: `${col.name}\n${col.city} · ${col.region}`, aicteId: col.aicteId }, position: { x: cx, y: cy }, classes: `college${col.openCases ? '' : ' quiet'}` });
      els.push({ data: { id: `own-${id}`, source: 'trust', target: id }, classes: 'own', selectable: false });
      const cs = trust.cases.filter((c) => c.aicteId === col.aicteId);
      cs.forEach((c, k) => {
        // Fan the cases out away from the centre.
        const spread = cs.length === 1 ? 0 : (k / (cs.length - 1) - 0.5) * 1.6;
        const ca = a + spread;
        els.push({
          data: { id: c.caseId, label: `${BUREAU_SHORT[c.bureau]}\n${c.category.split(' ')[0]}`, color: BUREAU_SOLID[bureauKind(c.bureau)], canOpen: c.canOpen },
          position: { x: cx + Math.cos(ca) * 120, y: cy + Math.sin(ca) * 95 },
          classes: `case${c.overdue ? ' overdue' : ''}${c.canOpen ? '' : ' locked'}`,
        });
        els.push({ data: { id: `e-${c.caseId}`, source: id, target: c.caseId }, classes: 'case', selectable: false });
      });
    });
    return els;
  }, [trust]);

  React.useEffect(() => {
    cyRef.current?.fit(undefined, 30);
  }, [elements]);

  return (
    <div
      style={{ height }}
      className="w-full"
      role="img"
      aria-label={`Graph: ${trust.name} with ${trust.colleges.length} colleges and ${trust.cases.length} open cases across ${trust.bureaus.length} bureaus. The table below lists the same cases for keyboard access.`}
    >
      <CytoscapeComponent
        elements={elements}
        stylesheet={stylesheet}
        layout={{ name: 'preset', fit: true, padding: 30 }}
        style={{ width: '100%', height: '100%' }}
        minZoom={0.3}
        maxZoom={2}
        wheelSensitivity={0.2}
        cy={(cy: Core) => {
          if (cyRef.current === cy) return;
          cyRef.current = cy;
          cy.on('tap', 'node.case', (evt) => { if (evt.target.data('canOpen')) onSelectCase?.(evt.target.id()); });
          cy.on('tap', 'node.college', (evt) => onSelectCollege?.(evt.target.data('aicteId')));
          cy.on('mouseover', 'node.case, node.college', () => { (cy.container() as HTMLElement).style.cursor = 'pointer'; });
          cy.on('mouseout', 'node', () => { (cy.container() as HTMLElement).style.cursor = 'default'; });
          setTimeout(() => cy.fit(undefined, 30), 50);
        }}
      />
    </div>
  );
}
