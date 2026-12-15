/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  Copy,
  Check,
  Pin,
  AlertTriangle,
} from 'lucide-react';
import { Note } from '../../types';
import { useLifeOS } from '../../context/LifeOSContext';

export function NotesView() {
  const { notes, addNote, updateNote, togglePinNote, deleteNote, showToast } = useLifeOS();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [activeEditingNote, setActiveEditingNote] = useState<Note | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Strategy');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Available categories
  const categories = Array.from(new Set(notes.map((n) => n.category))).filter(Boolean);

  // Check if form has dirty unsaved state
  const isFormDirty = () => {
    if (activeEditingNote) {
      return (
        title !== activeEditingNote.title ||
        content !== activeEditingNote.content ||
        category !== activeEditingNote.category
      );
    }
    return Boolean(title.trim() || content.trim());
  };

  const handleModalCloseAttempt = () => {
    if (isFormDirty()) {
      setShowDiscardConfirm(true);
    } else {
      setIsEditorOpen(false);
    }
  };

  const forceCloseModal = () => {
    setShowDiscardConfirm(false);
    setIsEditorOpen(false);
    setValidationError(null);
  };

  // Sorting: Pinned notes always surface first, followed by most recently updated
  const sortedNotes = [...notes].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return b.updatedAt - a.updatedAt;
  });

  const filteredNotes = sortedNotes.filter((note) => {
    if (selectedCategory !== 'all' && note.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        note.title.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q) ||
        note.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openNewNoteModal = () => {
    setActiveEditingNote(null);
    setTitle('');
    setContent('');
    setCategory('Strategy');
    setValidationError(null);
    setIsEditorOpen(true);
  };

  const openEditNoteModal = (note: Note) => {
    setActiveEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setValidationError(null);
    setIsEditorOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle) {
      setValidationError('Memo title cannot be empty.');
      return;
    }
    if (trimmedTitle.length > 150) {
      setValidationError('Memo title cannot exceed 150 characters.');
      return;
    }
    if (!trimmedContent) {
      setValidationError('Memo content cannot be empty.');
      return;
    }
    if (trimmedContent.length > 5000) {
      setValidationError('Memo content cannot exceed 5000 characters.');
      return;
    }

    if (activeEditingNote) {
      updateNote(activeEditingNote.id, {
        title: trimmedTitle,
        content: trimmedContent,
        category: category.trim() || 'General',
      });
    } else {
      addNote({
        title: trimmedTitle,
        content: trimmedContent,
        category: category.trim() || 'General',
      });
    }

    setIsEditorOpen(false);
  };

  const handleCopyNote = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast({ title: 'Memo Copied', message: 'Note copied to clipboard', type: 'success' });
  };

  const confirmDelete = () => {
    if (noteToDelete) {
      deleteNote(noteToDelete);
      setNoteToDelete(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header and Action Ribbon */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E8E4DC]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold font-display text-[#20242C] tracking-wide">
              Smart Notes
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] text-[#687080] border border-[#E8E4DC] font-bold">
              Knowledge Vault
            </span>
          </div>
          <p className="text-xs text-[#687080] mt-0.5 font-sans">
            Searchable on-device repository for ideas, directives, and transcripts.
          </p>
        </div>

        <button
          onClick={openNewNoteModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs tracking-wide shadow-sm shadow-[#C5A059]/20 cursor-pointer transition-colors shrink-0 min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>New Memo</span>
        </button>
      </div>

      {/* Search and Category Filter Ribbon */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer min-h-[40px] flex items-center ${
              selectedCategory === 'all'
                ? 'bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 shadow-xs'
                : 'text-[#687080] hover:text-[#20242C] hover:bg-white'
            }`}
          >
            All Memos ({notes.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer min-h-[40px] flex items-center ${
                selectedCategory === cat
                  ? 'bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/40 shadow-xs'
                  : 'text-[#687080] hover:text-[#20242C] hover:bg-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8C94A4] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memo contents..."
            className="w-full bg-white border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl pl-9 pr-3 py-2 text-xs text-[#20242C] placeholder-[#8C94A4] focus:outline-none shadow-xs"
          />
        </div>
      </div>

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredNotes.length === 0 ? (
          <div className="col-span-full p-12 rounded-2xl bg-white border border-[#E8E4DC] text-center shadow-xs">
            <FileText className="w-10 h-10 text-[#C4BCAB] mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#20242C]">No knowledge memos found</h3>
            <p className="text-xs text-[#687080] max-w-sm mx-auto mt-1">
              Create a new memo or adjust your keyword search.
            </p>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isCopied = copiedId === note.id;
            return (
              <div
                key={note.id}
                className={`group p-5 rounded-xl transition-all flex flex-col justify-between shadow-xs hover:shadow-sm ${
                  note.isPinned
                    ? 'bg-white border-2 border-[#C5A059]/40 ring-2 ring-[#C5A059]/10'
                    : 'bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#F0E8D8] text-[#8C6D2B] border border-[#C5A059]/30 font-bold">
                        {note.category}
                      </span>
                      {note.isPinned && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold text-[#8C6D2B] bg-[#FAF3E0] px-1.5 py-0.5 rounded border border-[#C5A059]/30">
                          <Pin className="w-2.5 h-2.5 fill-current" />
                          PINNED
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#687080] font-mono">
                      {new Date(note.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#20242C] group-hover:text-[#8C6D2B] transition-colors mb-2 break-words">
                    {note.title}
                  </h3>

                  <p className="text-xs text-[#687080] line-clamp-4 leading-relaxed whitespace-pre-wrap font-sans break-words">
                    {note.content}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F0ECE4] flex items-center justify-between text-xs text-[#687080]">
                  <button
                    onClick={() => handleCopyNote(note.id, `${note.title}\n\n${note.content}`)}
                    className="hover:text-[#C5A059] transition-colors flex items-center gap-1 cursor-pointer font-medium p-1 min-h-[32px]"
                    title="Copy note"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="text-[11px]">{isCopied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => togglePinNote(note.id)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center ${
                        note.isPinned
                          ? 'text-[#8C6D2B] bg-[#F0E8D8]'
                          : 'hover:text-[#C5A059] hover:bg-[#FAF9F6] text-[#8C94A4]'
                      }`}
                      title={note.isPinned ? 'Unpin memo' : 'Pin memo to top'}
                    >
                      <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      onClick={() => openEditNoteModal(note)}
                      className="p-1.5 rounded-lg hover:text-[#C5A059] hover:bg-[#FAF9F6] transition-colors cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center"
                      title="Edit note"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setNoteToDelete(note.id)}
                      className="p-1.5 rounded-lg hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Editor Modal */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs"
            onClick={handleModalCloseAttempt}
          />

          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-6 z-10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E4DC]">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#C5A059]" />
                <h3 className="text-base font-bold font-display text-[#20242C]">
                  {activeEditingNote ? 'Edit Knowledge Memo' : 'New Knowledge Memo'}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleModalCloseAttempt}
                className="text-[#687080] hover:text-[#20242C] p-2 cursor-pointer"
                aria-label="Close editor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {validationError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{validationError}</span>
              </div>
            )}

            <form onSubmit={handleSaveNote} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-mono uppercase text-[#485060] font-bold">
                    Memo Title *
                  </label>
                  <span className="text-[10px] font-mono text-[#8C94A4]">
                    {title.length}/150
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="e.g. Asymmetric Growth Tactics"
                  className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3.5 py-2.5 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#485060] mb-1 font-bold">
                  Category Tag
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Strategy, Leadership, Operations, Personal..."
                  className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-mono uppercase text-[#485060] font-bold">
                    Memo Content *
                  </label>
                  <span className="text-[10px] font-mono text-[#8C94A4]">
                    {content.length}/5000
                  </span>
                </div>
                <textarea
                  rows={8}
                  required
                  maxLength={5000}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Type notes, framework outlines, or transcripts..."
                  className="w-full bg-[#FAF9F6] border border-[#E8E4DC] focus:border-[#C5A059] rounded-xl p-3.5 text-sm text-[#20242C] placeholder-[#8C94A4] focus:outline-none resize-none font-sans"
                />
              </div>

              <div className="pt-3 border-t border-[#E8E4DC] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleModalCloseAttempt}
                  className="px-4 py-2 rounded-xl text-xs text-[#687080] hover:text-[#20242C] cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white font-semibold text-xs shadow-sm shadow-[#C5A059]/20 cursor-pointer transition-colors min-h-[44px]"
                >
                  {activeEditingNote ? 'Update Memo' : 'Save Memo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discard Confirmation Alert */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/50 backdrop-blur-xs"
            onClick={() => setShowDiscardConfirm(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-5 z-20 space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#20242C]">Discard Unsaved Changes?</h3>
            </div>
            <p className="text-xs text-[#687080] leading-relaxed">
              You have unsaved text in this memo. Closing will discard your modifications.
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#687080] hover:text-[#20242C] cursor-pointer"
              >
                Continue Editing
              </button>
              <button
                type="button"
                onClick={forceCloseModal}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs cursor-pointer transition-colors"
              >
                Discard & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {noteToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#20242C]/40 backdrop-blur-xs"
            onClick={() => setNoteToDelete(null)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-[#E8E4DC] shadow-2xl p-5 z-10 space-y-3">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#20242C]">Delete Memo</h3>
            </div>
            <p className="text-xs text-[#687080] leading-relaxed">
              Are you sure you want to delete this memo? This on-device action cannot be undone.
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setNoteToDelete(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#687080] hover:text-[#20242C] cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs cursor-pointer transition-colors min-h-[44px]"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
