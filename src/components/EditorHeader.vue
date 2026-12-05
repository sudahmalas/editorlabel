<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  Code2,
  CopyPlus,
  Download,
  FilePlus2,
  FolderOpen,
  LogOut,
  MoreHorizontal,
  Redo2,
  Save,
  Server,
  Undo2,
  Upload,
} from 'lucide-vue-next'

const props = defineProps({
  page: { type: Object, required: true },
  templateId: { type: Number, default: null },
  isDirty: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false },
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
  'open-endpoint',
  'inspect-json',
  'import-json',
  'export-json',
  'logout',
])

const moreMenuOpen = ref(false)
const moreMenuRef = ref(null)

const displayUserName = computed(
  () => props.user?.name || props.user?.username || 'User',
)

const cleanApiHost = computed(() =>
  String(props.apiUrl || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, ''),
)

const statusLabel = computed(() => {
  if (props.isSaving) return 'Menyimpan...'
  if (props.isDirty) return 'Belum disimpan'
  if (props.templateId) return 'Tersimpan'
  return ''
})

const runMenuAction = (eventName) => {
  moreMenuOpen.value = false
  emit(eventName)
}

const handleClickOutside = (event) => {
  if (!moreMenuOpen.value) return
  if (moreMenuRef.value && !moreMenuRef.value.contains(event.target)) {
    moreMenuOpen.value = false
  }
}

const handleKeyDown = (event) => {
  if (event.key === 'Escape' && moreMenuOpen.value) {
    moreMenuOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('pointerdown', handleClickOutside)
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('pointerdown', handleClickOutside)
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <header class="relative z-40 flex h-11 shrink-0 items-center justify-between gap-3 border-b border-neutral-800 bg-[#242424] px-3 text-neutral-200 select-none">
    <!-- Kiri: Wordmark + File + History (Pola Figma / Editor Desktop) -->
    <div class="flex min-w-0 items-center gap-1">
      <span class="pr-2 text-xs font-semibold tracking-tight text-white">
        Label Editor
      </span>

      <div class="mx-1 h-4 w-px bg-neutral-700" />

      <button
        type="button"
        class="inline-flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white"
        title="Buat Template Baru"
        @click="emit('new-template')"
      >
        <FilePlus2 class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">Baru</span>
      </button>

      <button
        type="button"
        class="inline-flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white"
        title="Buka Template"
        @click="emit('open-browser')"
      >
        <FolderOpen class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">Buka</span>
      </button>

      <div class="mx-1 h-4 w-px bg-neutral-700" />

      <button
        type="button"
        :disabled="!canUndo"
        class="flex h-7 w-7 items-center justify-center rounded text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white disabled:pointer-events-none disabled:opacity-30"
        title="Undo (Ctrl+Z)"
        @click="emit('undo')"
      >
        <Undo2 class="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        :disabled="!canRedo"
        class="flex h-7 w-7 items-center justify-center rounded text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white disabled:pointer-events-none disabled:opacity-30"
        title="Redo (Ctrl+Y)"
        @click="emit('redo')"
      >
        <Redo2 class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- Tengah: Status tenang tanpa pill dekoratif -->
    <div class="hidden md:flex items-center text-[11px] text-neutral-400">
      <span v-if="statusLabel">{{ statusLabel }}</span>
    </div>

    <!-- Kanan: Simpan + Opsi Lainnya + Pengguna -->
    <div class="flex shrink-0 items-center gap-1.5">
      <button
        v-if="templateId"
        type="button"
        :disabled="isSaving"
        class="inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white disabled:opacity-50"
        title="Simpan Sebagai Baru (Save As)"
        @click="emit('save-as')"
      >
        <CopyPlus class="h-3.5 w-3.5" />
        <span class="hidden lg:inline">Save As</span>
      </button>

      <button
        type="button"
        :disabled="isSaving"
        class="inline-flex h-7 items-center gap-1.5 rounded bg-[#0D99FF] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0B87E0] disabled:opacity-60"
        title="Simpan Template ke Worklist"
        @click="emit('save')"
      >
        <Save class="h-3.5 w-3.5" />
        <span>{{ isSaving ? 'Menyimpan...' : templateId ? 'Update' : 'Simpan' }}</span>
      </button>

      <!-- Menu Lainnya -->
      <div ref="moreMenuRef" class="relative">
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded text-neutral-300 transition-colors hover:bg-neutral-700/70 hover:text-white"
          :class="{ 'bg-neutral-700 text-white': moreMenuOpen }"
          title="Menu Lainnya"
          @click="moreMenuOpen = !moreMenuOpen"
        >
          <MoreHorizontal class="h-4 w-4" />
        </button>

        <div
          v-if="moreMenuOpen"
          class="absolute right-0 mt-1.5 w-56 rounded-md border border-neutral-700 bg-[#2C2C2C] py-1 text-xs text-neutral-200 shadow-xl"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#0D99FF] hover:text-white"
            @click="runMenuAction('import-json')"
          >
            <Upload class="h-3.5 w-3.5 opacity-80" />
            <span>Import JSON...</span>
          </button>
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#0D99FF] hover:text-white"
            @click="runMenuAction('export-json')"
          >
            <Download class="h-3.5 w-3.5 opacity-80" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#0D99FF] hover:text-white"
            @click="runMenuAction('inspect-json')"
          >
            <Code2 class="h-3.5 w-3.5 opacity-80" />
            <span>Lihat Payload JSON</span>
          </button>

          <div class="my-1 border-t border-neutral-700" />

          <button
            type="button"
            class="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[#0D99FF] hover:text-white"
            @click="runMenuAction('open-endpoint')"
          >
            <span class="flex items-center gap-2.5 truncate">
              <Server class="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span class="truncate">{{ cleanApiHost || 'Endpoint Server' }}</span>
            </span>
            <span class="shrink-0 text-[10px] opacity-75">Ubah</span>
          </button>
        </div>
      </div>

      <div class="mx-1 h-4 w-px bg-neutral-700" />

      <span class="hidden lg:inline max-w-36 truncate px-1 text-xs text-neutral-300">
        {{ displayUserName }}
      </span>

      <button
        type="button"
        class="flex h-7 w-7 items-center justify-center rounded text-neutral-400 transition-colors hover:bg-neutral-700/70 hover:text-white"
        title="Logout"
        @click="emit('logout')"
      >
        <LogOut class="h-3.5 w-3.5" />
      </button>
    </div>
  </header>
</template>
