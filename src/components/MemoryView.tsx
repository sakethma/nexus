import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Edit3,
  Link2,
  Network,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { analyzeVisionApi } from '../lib/api.ts';
import type { MemoryItem } from '../types/nexus.ts';

interface MemoryViewProps {
  memories: MemoryItem[];
  emotionalMemoryEnabled: boolean;
  onAddMemory: (item: Omit<MemoryItem, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>) => Promise<void>;
  onUpdateMemory: (item: MemoryItem) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onAddTaskFromVision: (title: string) => Promise<void>;
  onRecordTelemetry: (endpoint: string, model: string, durationMs: number, status: 'ok' | 'error') => void;
}

type MemorySubTab = 'library' | 'graph' | 'vision' | 'emotional';

export const MemoryView: React.FC<MemoryViewProps> = ({
  memories,
  emotionalMemoryEnabled,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onAddTaskFromVision,
  onRecordTelemetry,
}) => {
  const [subTab, setSubTab] = useState<MemorySubTab>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [memoryType, setMemoryType] = useState<MemoryItem['memoryType']>('emotional');
  const [sourceType, setSourceType] = useState<MemoryItem['sourceType']>('note');
  const [entityKind, setEntityKind] = useState<MemoryItem['entityKind']>('note');
  const [tagsText, setTagsText] = useState('');
  const [deadline, setDeadline] = useState('');
  const [importance, setImportance] = useState(7);

  // Knowledge graph pan/zoom/selection state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Vision OCR capture state
  const [visionImage, setVisionImage] = useState<string | null>(null);
  const [visionPrompt, setVisionPrompt] = useState('Extract key text, deadlines, and notes for MEMORA.');
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<{
    title: string;
    summary: string;
    extractedText: string;
    sourceType: MemoryItem['sourceType'];
    entityKind: MemoryItem['entityKind'];
    deadline: string;
    tags: string[];
    actionItems?: string[];
  } | null>(null);
  const visionInputRef = useRef<HTMLInputElement | null>(null);

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (subTab === 'emotional' && m.memoryType !== 'emotional' && m.memoryType !== 'preference') {
        return false;
      }
      if (subTab === 'library' && typeFilter !== 'all' && m.memoryType !== typeFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [memories, subTab, typeFilter, searchQuery]);

  const resetForm = () => {
    setTitle('');
    setSummary('');
    setContent('');
    setMemoryType('emotional');
    setSourceType('note');
    setEntityKind('note');
    setTagsText('');
    setDeadline('');
    setImportance(7);
    setEditingId(null);
    setShowAddForm(false);
  };

  const openEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setTitle(m.title);
    setSummary(m.summary);
    setContent(m.content);
    setMemoryType(m.memoryType);
    setSourceType(m.sourceType);
    setEntityKind(m.entityKind);
    setTagsText(m.tags.join(', '));
    setDeadline(m.deadline);
    setImportance(m.importance);
    setShowAddForm(true);
    setSubTab('library');
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (editingId) {
      const existing = memories.find((m) => m.id === editingId);
      if (existing) {
        await onUpdateMemory({
          ...existing,
          title: title.trim(),
          summary: summary.trim() || content.trim().slice(0, 140),
          content: content.trim(),
          memoryType,
          sourceType,
          entityKind,
          tags,
          deadline: deadline.trim(),
          importance,
        });
      }
    } else {
      await onAddMemory({
        title: title.trim(),
        summary: summary.trim() || content.trim().slice(0, 140),
        content: content.trim(),
        memoryType,
        sourceType,
        entityKind,
        tags,
        relatedIds: [],
        deadline: deadline.trim(),
        importance,
      });
    }
    resetForm();
  };

  const handleToggleLink = async (source: MemoryItem, targetId: string) => {
    if (source.id === targetId) return;
    const exists = source.relatedIds.includes(targetId);
    const nextIds = exists
      ? source.relatedIds.filter((id) => id !== targetId)
      : [...source.relatedIds, targetId].slice(0, 20);
    await onUpdateMemory({ ...source, relatedIds: nextIds });
  };

  // Compute deterministic circular/force-like coordinates for Knowledge Graph
  const graphLayout = useMemo(() => {
    const cx = 360;
    const cy = 220;
    const count = Math.max(1, memories.length);
    return memories.map((m, idx) => {
      const ring = idx % 2 === 0 ? 145 : 92;
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      return {
        memory: m,
        x: cx + Math.cos(angle) * ring,
        y: cy + Math.sin(angle) * ring,
      };
    });
  }, [memories]);

  const selectedNode = memories.find((m) => m.id === selectedNodeId) ?? memories[0] ?? null;

  const handleVisionFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVisionImage(reader.result);
        setVisionResult(null);
        setVisionError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runVisionAnalysis = async () => {
    if (!visionImage) return;
    setVisionLoading(true);
    setVisionError(null);
    const started = performance.now();
    try {
      const result = await analyzeVisionApi({
        imageDataUrl: visionImage,
        prompt: visionPrompt,
      });
      setVisionResult(result);
      onRecordTelemetry('/api/vision/analyze', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'ok');
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : 'Vision analysis failed');
      onRecordTelemetry('/api/vision/analyze', 'gemini-4-hydrogen', Math.round(performance.now() - started), 'error');
    } finally {
      setVisionLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--text-muted)]">
            MEMORA Second Brain · Emotional Memory {emotionalMemoryEnabled ? 'Active' : 'Paused'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
            Memory Universe
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setShowAddForm((v) => !v);
            setSubTab('library');
          }}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Memory
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] overflow-x-auto">
        {(
          [
            ['library', 'Memory Library'],
            ['emotional', 'Emotional Vault'],
            ['graph', 'Knowledge Graph'],
            ['vision', 'Screenshot & Vision OCR'],
          ] as Array<[MemorySubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Add / Edit Memory Form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveMemory}
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {editingId ? 'Edit Memory' : 'Capture New Memory'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Favorite food, exam date, architecture note..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Type</span>
                <select
                  value={memoryType}
                  onChange={(e) => setMemoryType(e.target.value as MemoryItem['memoryType'])}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  <option value="emotional">Emotional</option>
                  <option value="preference">Preference</option>
                  <option value="project">Project</option>
                  <option value="semantic">Semantic</option>
                  <option value="episodic">Episodic</option>
                  <option value="procedural">Procedural</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Entity</span>
                <select
                  value={entityKind}
                  onChange={(e) => setEntityKind(e.target.value as MemoryItem['entityKind'])}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  <option value="preference">Preference</option>
                  <option value="person">Person</option>
                  <option value="project">Project</option>
                  <option value="event">Event</option>
                  <option value="note">Note</option>
                  <option value="document">Document</option>
                  <option value="idea">Idea</option>
                  <option value="topic">Topic</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Priority</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular text-[var(--text-primary)]"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Details</span>
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the memory clearly so NEXUS and Amma can recall it naturally when relevant..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Tags (comma separated)
              </span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="exam, comfort-food, family"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Important Date / Deadline (optional)
              </span>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="e.g. Dec 18, Next Friday"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Save to MEMORA'}
            </button>
          </div>
        </form>
      )}

      {/* Library & Emotional Vault Views */}
      {(subTab === 'library' || subTab === 'emotional') && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask MEMORA: search notes, exams, favorite foods, code snippets..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {subTab === 'library' && (
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="all">All Memory Types</option>
                <option value="emotional">Emotional</option>
                <option value="preference">Preference</option>
                <option value="project">Project</option>
                <option value="semantic">Semantic</option>
                <option value="episodic">Episodic</option>
                <option value="procedural">Procedural</option>
              </select>
            )}
          </div>

          {filteredMemories.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">No matching memories yet</p>
              <p className="text-xs text-[var(--text-muted)]">
                Add personal details, study notes, or scan a screenshot — you stay in full control to edit or delete anything.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
              {filteredMemories.map((m) => (
                <article key={m.id} className="p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {m.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
                        <span className="capitalize">{m.memoryType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{m.sourceType}</span>
                        {m.deadline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--accent-primary)] font-medium">
                              Date: {m.deadline}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">Importance {m.importance}/10</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label={`Edit ${m.title}`}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteMemory(m.id)}
                        aria-label={`Delete ${m.title}`}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{m.content}</p>

                  {m.tags.length > 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Tags: {m.tags.join(' · ')}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Interactive 2D Knowledge Graph */}
      {subTab === 'graph' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Network className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Drag canvas to pan · Click any node to inspect &amp; link</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2, Number((z + 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
                  aria-label="Reset view"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className="h-[440px] bg-[var(--bg-canvas)] cursor-grab active:cursor-grabbing relative overflow-hidden"
              onMouseDown={(e) => {
                setDragging(true);
                dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
              }}
              onMouseMove={(e) => {
                if (!dragging) return;
                setPan({
                  x: e.clientX - dragStartRef.current.x,
                  y: e.clientY - dragStartRef.current.y,
                });
              }}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
            >
              <svg viewBox="0 0 720 440" className="w-full h-full">
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {/* Edges */}
                  {graphLayout.map(({ memory, x, y }) =>
                    memory.relatedIds.map((rid) => {
                      const target = graphLayout.find((n) => n.memory.id === rid);
                      if (!target) return null;
                      return (
                        <line
                          key={`${memory.id}-${rid}`}
                          x1={x}
                          y1={y}
                          x2={target.x}
                          y2={target.y}
                          stroke="var(--accent-primary)"
                          strokeOpacity={0.35}
                          strokeWidth={1.6}
                        />
                      );
                    })
                  )}

                  {/* Nodes */}
                  {graphLayout.map(({ memory, x, y }) => {
                    const isSelected = selectedNode?.id === memory.id;
                    const radius = 14 + Math.min(10, memory.importance);
                    return (
                      <g
                        key={memory.id}
                        transform={`translate(${x}, ${y})`}
                        onClick={() => setSelectedNodeId(memory.id)}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle
                            r={radius + 7}
                            fill="var(--orb-glow)"
                          />
                        )}
                        <circle
                          r={radius}
                          fill={isSelected ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                          stroke="var(--accent-primary)"
                          strokeWidth={isSelected ? 2.5 : 1.5}
                        />
                        <text
                          y={radius + 16}
                          textAnchor="middle"
                          fill="var(--text-primary)"
                          fontSize={11}
                          fontWeight={isSelected ? 600 : 500}
                        >
                          {memory.title.slice(0, 22)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          </div>

          {/* Node Inspector & Relationship Editor */}
          <div className="lg:col-span-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            {selectedNode ? (
              <>
                <div>
                  <p className="text-xs text-[var(--text-muted)] capitalize">
                    {selectedNode.memoryType} · {selectedNode.entityKind}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-1">
                    {selectedNode.title}
                  </h3>
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {selectedNode.content}
                </p>
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                  <p className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    Connected Nodes
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {memories
                      .filter((other) => other.id !== selectedNode.id)
                      .map((other) => {
                        const linked = selectedNode.relatedIds.includes(other.id);
                        return (
                          <button
                            key={other.id}
                            type="button"
                            onClick={() => void handleToggleLink(selectedNode, other.id)}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                              linked
                                ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-medium'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            <span className="truncate">{other.title}</span>
                            <span>{linked ? 'Linked' : 'Link'}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">Add memories to visualize their graph.</p>
            )}
          </div>
        </div>
      )}

      {/* Screenshot & Vision OCR Importer */}
      {subTab === 'vision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Screenshot &amp; Document Intelligence
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Upload a screenshot, receipt, handwritten study note, or diagram. Gemini Vision extracts text, detects deadlines, tags concepts, and prepares it for MEMORA.
            </p>

            <input
              ref={visionInputRef}
              type="file"
              accept="image/*"
              onChange={handleVisionFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => visionInputRef.current?.click()}
              className="w-full min-h-[140px] rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex flex-col items-center justify-center gap-2 p-4 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              {visionImage ? (
                <img
                  src={visionImage}
                  alt="Selected for OCR analysis"
                  className="max-h-56 rounded-xl object-contain"
                />
              ) : (
                <>
                  <Upload className="w-6 h-6 text-[var(--accent-primary)]" />
                  <span className="font-medium text-[var(--text-primary)]">
                    Choose image, screenshot, or receipt
                  </span>
                  <span className="text-[var(--text-muted)]">PNG, JPG, WEBP</span>
                </>
              )}
            </button>

            <input
              type="text"
              value={visionPrompt}
              onChange={(e) => setVisionPrompt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              placeholder="What should Vision Agent focus on?"
            />

            <button
              type="button"
              disabled={!visionImage || visionLoading}
              onClick={() => void runVisionAnalysis()}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {visionLoading ? 'Reading & Extracting...' : 'Analyze with Vision Agent'}
            </button>

            {visionError && <p className="text-xs text-[var(--status-danger)]">{visionError}</p>}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Extracted Intelligence
            </h3>
            {!visionResult ? (
              <p className="text-sm text-[var(--text-muted)] py-8">
                Upload an image and click Analyze to extract OCR text, tags, deadlines, and tasks.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h4 className="text-base font-semibold text-[var(--text-primary)]">
                    {visionResult.title}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {visionResult.sourceType} · {visionResult.entityKind}
                    {visionResult.deadline ? ` · Deadline: ${visionResult.deadline}` : ''}
                  </p>
                </div>

                <p className="text-sm text-[var(--text-secondary)]">{visionResult.summary}</p>

                <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] space-y-1">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">Extracted Text (OCR)</p>
                  <pre className="text-xs font-mono-tabular whitespace-pre-wrap text-[var(--text-primary)] max-h-40 overflow-auto">
                    {visionResult.extractedText}
                  </pre>
                </div>

                {visionResult.tags.length > 0 && (
                  <p className="text-xs text-[var(--text-muted)]">
                    Tags: {visionResult.tags.join(' · ')}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddMemory({
                        title: visionResult.title,
                        summary: visionResult.summary,
                        content: `${visionResult.summary}\n\nExtracted OCR:\n${visionResult.extractedText}`,
                        memoryType: 'semantic',
                        sourceType: visionResult.sourceType || 'screenshot',
                        entityKind: visionResult.entityKind || 'document',
                        tags: visionResult.tags || [],
                        relatedIds: [],
                        deadline: visionResult.deadline || '',
                        importance: 7,
                      });
                      setSubTab('library');
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium cursor-pointer"
                  >
                    Save to MEMORA
                  </button>

                  {visionResult.actionItems && visionResult.actionItems.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        for (const item of visionResult.actionItems!.slice(0, 3)) {
                          await onAddTaskFromVision(item);
                        }
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      Create {Math.min(3, visionResult.actionItems.length)} Tasks
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
