<script setup>
import {
  FilePlus2,
  FolderOpen,
  Save,
  CopyPlus,
  Undo2,
  Redo2,
  Grid3x3,
  Eye,
  ZoomIn,
  ZoomOut,
  Server,
  LogOut,
  Code2,
} from 'lucide-vue-next'

defineProps({
  page: { type: Object, required: true },
  templateId: { type: Number, default: null },
  isDirty: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false },
  zoom: { type: Number, default: 2 },
  showGrid: { type: Boolean, default: true },
  previewWithSample: { type: Boolean, default: false },
  apiUrl: { type: String, default: '' },
  user: { type: Object, default: null },
})

const emit = defineEmits([
  'new-template',
  'open-browser',
  'save',
  'save-as',
  'undo',
  'redo',
  'zoom-in',
  'zoom-out',
  'toggle-grid',
  'toggle-preview',
  'open-endpoint',
  'inspect-json',
  'logout',
])
</script>

<template>
  <header class="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-3 text-white">
    <!-- Left: Brand + File Actions -->
    <div class="flex min-w-0 items-center gap-2">
      <div class="flex items-center gap-2 pr-2 border-r border-slate-700">
        <span class="rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">
          DOM/SVG
        </span>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 text-xs font-bold truncate max-w-52">
            <span class="truncate">{{ page.title || 'Template Baru' }}</span>
            <span v-if="isDirty" class="text-amber-400" title="Belum disimpan">●</span>
          </div>
          <div class="text-[10px] text-slate-400">
            {{ templateId ? `ID #${templateId}` : 'Draft Baru' }} · {{ page.tipe }}
          </div>
        </div>
      </div>

      <button
        type="button"
        class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        title="Template Baru"
        @click="emit('new-template')"
      >
        <FilePlus2 class="h-4 w-4 text-sky-400" />
        <span class="hidden md:inline">Baru</span>
      </button>

      <button
        type="button"
        class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        title="Buka Template Tersimpan di Worklist"
        @click="emit('open-browser')"
      >
        <FolderOpen class="h-4 w-4 text-amber-400" />
        <span class="hidden md:inline">Buka</span>
      </button>

      <button
        type="button"
        :disabled="isSaving"
        class="flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
        title="Simpan ke Worklist"
        @click="emit('save')"
      >
        <Save class="h-3.5 w-3.5" />
        <span>{{ isSaving ? 'Menyimpan...' : templateId ? 'Update' : 'Simpan' }}</span>
      </button>

      <button
        v-if="templateId"
        type="button"
        :disabled="isSaving"
        class="flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        title="Simpan Sebagai Template Baru"
        @click="emit('save-as')"
      >
        <CopyPlus class="h-3.5 w-3.5" />
        <span class="hidden lg:inline">Save As</span>
      </button>
    </div>

    <!-- Center: Canvas Tools -->
    <div class="flex items-center gap-1">
      <button
        type="button"
        :disabled="!canUndo"
        class="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
        title="Undo (Ctrl+Z)"
        @click="emit('undo')"
      >
        <Undo2 class="h-4 w-4" />
      </button>
      <button
        type="button"
        :disabled="!canRedo"
        class="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
        title="Redo (Ctrl+Y)"
        @click="emit('redo')"
      >
        <Redo2 class="h-4 w-4" />
      </button>

      <div class="mx-1 h-4 w-px bg-slate-700" />

      <button
        type="button"
        class="rounded p-1.5 text-slate-300 hover:bg-slate-800"
        title="Perkecil"
        @click="emit('zoom-out')"
      >
        <ZoomOut class="h-4 w-4" />
      </button>
      <span class="w-11 text-center text-xs font-mono text-slate-300">
        {{ Math.round(zoom * 100) }}%
      </span>
      <button
        type="button"
        class="rounded p-1.5 text-slate-300 hover:bg-slate-800"
        title="Perbesar"
        @click="emit('zoom-in')"
      >
        <ZoomIn class="h-4 w-4" />
      </button>

      <div class="mx-1 h-4 w-px bg-slate-700" />

      <button
        type="button"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition"
        :class="showGrid ? 'bg-slate-700 text-sky-300' : 'text-slate-300 hover:bg-slate-800'"
        title="Tampilkan / Sembunyikan Grid 1mm"
        @click="emit('toggle-grid')"
      >
        <Grid3x3 class="h-3.5 w-3.5" />
        <span class="hidden lg:inline">Grid</span>
      </button>

      <button
        type="button"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition"
        :class="previewWithSample ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'"
        title="Toggle Preview Data Sampel vs Placeholder {variabel}"
        @click="emit('toggle-preview')"
      >
        <Eye class="h-3.5 w-3.5" />
        <span>{{ previewWithSample ? 'Mode Sampel' : 'Mode Variabel' }}</span>
      </button>

      <button
        type="button"
        class="rounded-md p-1.5 text-slate-300 hover:bg-slate-800"
        title="Lihat Payload JSON DOM/SVG"
        @click="emit('inspect-json')"
      >
        <Code2 class="h-4 w-4" />
      </button>
    </div>

    <!-- Right: Endpoint & Account -->
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-500"
        title="Ubah Endpoint API Worklist"
        @click="emit('open-endpoint')"
      >
        <Server class="h-3.5 w-3.5 text-emerald-400" />
        <span class="hidden xl:inline max-w-44 truncate">{{ apiUrl }}</span>
      </button>

      <span class="hidden md:inline text-xs text-slate-300">
        {{ user?.name || user?.username || 'User' }}
      </span>

      <button
        type="button"
        class="rounded-md p-1.5 text-slate-300 hover:bg-rose-600/20 hover:text-rose-300"
        title="Logout"
        @click="emit('logout')"
      >
        <LogOut class="h-4 w-4" />
      </button>
    </div>
  </header>
</template>
