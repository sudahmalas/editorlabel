<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ALargeSmall,
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Copy,
  Italic,
  Layers,
  Server,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  X,
} from 'lucide-vue-next'
import { getApiUrl, isAuthenticated, labelApi, setApiUrl } from '@/services/api'
import { AVAILABLE_FONTS, SYSTEM_FALLBACK_FONTS, formatCssFontFamily } from '@/constants/erpWidgets'
import { useLabelEditor } from '@/composables/useLabelEditor'
import { useLocalFonts } from '@/composables/useLocalFonts'
import LoginView from './components/LoginView.vue'
import EditorHeader from './components/EditorHeader.vue'
import LeftToolkit from './components/LeftToolkit.vue'
import DesignCanvas from './components/DesignCanvas.vue'
import PropertiesPanel from './components/PropertiesPanel.vue'
import TemplateBrowserModal from './components/TemplateBrowserModal.vue'
import SearchableSelect from './components/SearchableSelect.vue'

const {
  localFontsSupported,
  localFontFamilies,
  isLoadingLocalFonts,
  localFontsLoaded,
  localFontsError,
  loadLocalFonts,
} = useLocalFonts()

const fontSelectOptions = computed(() => {
  const seen = new Set()
  const list = []

  for (const f of AVAILABLE_FONTS) {
    seen.add(f.value.toLowerCase())
    list.push({
      value: f.value,
      label: f.label,
      group: 'Font Bawaan Aplikasi (Embed Print)',
      style: { fontFamily: formatCssFontFamily(f.value) },
      keywords: 'aplikasi embed print',
    })
  }

  for (const fam of localFontFamilies.value) {
    const key = fam.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    list.push({
      value: fam,
      label: fam,
      group: 'Font Laptop (Terinstal)',
      style: { fontFamily: formatCssFontFamily(fam) },
      keywords: 'laptop lokal windows system',
    })
  }

  for (const f of SYSTEM_FALLBACK_FONTS) {
    const key = f.value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    list.push({
      value: f.value,
      label: f.label,
      group: 'Font Sistem Standar',
      style: { fontFamily: formatCssFontFamily(f.value) },
      keywords: 'system os standar laptop',
    })
  }

  return list
})

const authenticated = ref(isAuthenticated())
const currentUser = ref(null)
const currentApiUrl = ref(getApiUrl())

const browserOpen = ref(false)
const endpointModalOpen = ref(false)
const jsonModalOpen = ref(false)
const endpointInput = ref(currentApiUrl.value)

const editor = useLabelEditor()

const bootstrapAuthenticatedSession = async () => {
  try {
    const meRes = await labelApi.me()
    currentUser.value = meRes?.data || meRes
    await editor.fetchEditorMetadata()
  } catch (err) {
    if (err.status === 401) {
      authenticated.value = false
      currentUser.value = null
    } else {
      editor.notify(err.message || 'Gagal memuat metadata editor dari API', 'error')
    }
  }
}

const onAuthenticated = async (user) => {
  currentUser.value = user
  currentApiUrl.value = getApiUrl()
  endpointInput.value = currentApiUrl.value
  authenticated.value = true
  await bootstrapAuthenticatedSession()
}

const handleLogout = async () => {
  await labelApi.logout()
  authenticated.value = false
  currentUser.value = null
}

const handleSaveEndpoint = async () => {
  const clean = setApiUrl(endpointInput.value)
  currentApiUrl.value = clean
  endpointInput.value = clean
  endpointModalOpen.value = false
  editor.notify(`Endpoint API diubah ke ${clean}`, 'info')
  await bootstrapAuthenticatedSession()
}

const handleToggleVisible = (id) => {
  const item = editor.widgets.value.find((w) => w.id === id)
  if (!item) return
  editor.updateWidget(id, { visible: item.visible === false }, true)
}

const handleToggleLock = (id) => {
  const item = editor.widgets.value.find((w) => w.id === id)
  if (!item) return
  editor.updateWidget(id, { locked: !item.locked }, true)
}

const handleUpdatePage = (patch) => {
  editor.page.value = { ...editor.page.value, ...patch }
  editor.isDirty.value = true
}

const handleNumericStyleInput = (field, rawVal, min) => {
  const widget = editor.activeWidget.value
  if (!widget || rawVal === '') return
  const parsed = Number(rawVal)
  if (!Number.isFinite(parsed) || parsed < min) return
  editor.updateWidget(widget.id, { [field]: parsed }, false)
}

const commitNumericStyleInput = (field, rawVal, min, max, fallback) => {
  const widget = editor.activeWidget.value
  if (!widget) return
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    editor.updateWidget(widget.id, { [field]: fallback }, true)
    return
  }
  const parsed = Number(rawVal)
  const clamped = Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
  editor.updateWidget(widget.id, { [field]: clamped }, true)
}

const jsonFileInputRef = ref(null)

const triggerImportJson = () => {
  jsonFileInputRef.value?.click()
}

const handleImportJsonFile = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const parsed = JSON.parse(text)
    editor.importFromJsonPayload(parsed)
    editor.notify(`Template JSON "${file.name}" berhasil dimuat`, 'success')
  } catch (err) {
    editor.notify(err.message || 'Gagal membaca file JSON template', 'error')
  } finally {
    event.target.value = ''
  }
}

const handleExportJson = () => {
  const payload = editor.serializePayload()
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const slug = String(payload.nama || 'template-label')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-|-$/g, '')
  a.href = url
  a.download = `${slug || 'template-label'}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  if (authenticated.value) {
    bootstrapAuthenticatedSession()
  }
})
</script>

<template>
  <!-- Login View -->
  <LoginView v-if="!authenticated" @authenticated="onAuthenticated" />

  <!-- Main Label Editor Workspace -->
  <div v-else class="flex h-screen flex-col overflow-hidden bg-slate-100">
    <EditorHeader
      :page="editor.page.value"
      :template-id="editor.currentTemplateId.value"
      :is-dirty="editor.isDirty.value"
      :is-saving="editor.isSaving.value"
      :can-undo="editor.canUndo.value"
      :can-redo="editor.canRedo.value"
      :api-url="currentApiUrl"
      :user="currentUser"
      @new-template="editor.newBlankTemplate()"
      @open-browser="browserOpen = true"
      @save="editor.saveCurrentTemplate(false)"
      @save-as="editor.saveCurrentTemplate(true)"
      @undo="editor.undo()"
      @redo="editor.redo()"
      @open-endpoint="endpointInput = currentApiUrl; endpointModalOpen = true"
      @inspect-json="jsonModalOpen = true"
      @import-json="triggerImportJson"
      @export-json="handleExportJson"
      @logout="handleLogout"
    />
    <input
      ref="jsonFileInputRef"
      type="file"
      accept="application/json,.json"
      class="hidden"
      @change="handleImportJsonFile"
    />

    <main class="flex min-h-0 flex-1 overflow-hidden">
      <LeftToolkit
        :widgets="editor.widgets.value"
        :selected-id="editor.selectedId.value"
        :selected-ids="editor.selectedIds.value"
        :presets="editor.presets.value"
        @add-widget="(type) => editor.addWidget(type)"
        @select="(id, opts) => editor.selectWidget(id, opts)"
        @move-layer="(id, dir) => editor.moveLayer(id, dir)"
        @delete-widget="(id) => editor.deleteWidget(id)"
        @toggle-visible="handleToggleVisible"
        @toggle-lock="handleToggleLock"
        @apply-preset="(p) => editor.applyPreset(p)"
      />

      <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
        <!-- Quick Typography / Multi-Select Context Bar -->
        <div class="flex min-h-9 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 py-1 text-[11px]">
          <div
            v-if="editor.selectedIds.value.length > 1"
            class="flex w-full flex-wrap items-center justify-between gap-2"
          >
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center gap-1 rounded bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700 ring-1 ring-sky-200">
                <Layers class="h-3 w-3" />
                {{ editor.selectedIds.value.length }} elemen dipilih
              </span>

              <div class="h-4 w-px bg-slate-200" />

              <!-- Align Batch Elemen -->
              <div class="flex items-center gap-0.5 rounded bg-slate-100 p-0.5">
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Kiri Bersama"
                  @click="editor.alignSelectedWidgets('left')"
                >
                  <AlignStartVertical class="h-3 w-3" />
                </button>
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Tengah Horizontal"
                  @click="editor.alignSelectedWidgets('center')"
                >
                  <AlignCenterVertical class="h-3 w-3" />
                </button>
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Kanan Bersama"
                  @click="editor.alignSelectedWidgets('right')"
                >
                  <AlignEndVertical class="h-3 w-3" />
                </button>
                <div class="mx-0.5 h-3.5 w-px bg-slate-300" />
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Atas Bersama"
                  @click="editor.alignSelectedWidgets('top')"
                >
                  <AlignStartHorizontal class="h-3 w-3" />
                </button>
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Tengah Vertikal"
                  @click="editor.alignSelectedWidgets('middle')"
                >
                  <AlignCenterHorizontal class="h-3 w-3" />
                </button>
                <button
                  type="button"
                  class="flex h-5 w-6 items-center justify-center rounded text-slate-600 transition hover:bg-white hover:text-sky-700 hover:shadow-xs"
                  title="Ratakan Bawah Bersama"
                  @click="editor.alignSelectedWidgets('bottom')"
                >
                  <AlignEndHorizontal class="h-3 w-3" />
                </button>
              </div>

              <span class="hidden lg:inline text-[10.5px] text-slate-400">
                Seret salah satu atau gunakan tombol panah untuk memindahkan bersama
              </span>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                class="inline-flex h-6 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[10.5px] font-medium text-slate-700 hover:bg-slate-50"
                title="Duplikat semua elemen terpilih (Ctrl+D)"
                @click="editor.duplicateSelected()"
              >
                <Copy class="h-3 w-3" />
                <span>Duplikat</span>
              </button>
              <button
                type="button"
                class="inline-flex h-6 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[10.5px] font-medium text-rose-700 hover:bg-rose-100"
                title="Hapus semua elemen terpilih (Del)"
                @click="editor.deleteWidget()"
              >
                <Trash2 class="h-3 w-3" />
                <span>Hapus</span>
              </button>
              <button
                type="button"
                class="inline-flex h-6 items-center rounded px-1.5 text-[10.5px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="Batalkan pilihan (Esc)"
                @click="editor.selectWidget(null)"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div
            v-else-if="editor.activeWidget.value?.type === 'label-txt'"
            class="flex flex-wrap items-center gap-1.5"
          >
            <div class="flex items-center gap-1 text-[10.5px] font-semibold text-slate-500">
              <Type class="h-3.5 w-3.5 text-sky-600" />
            </div>
            <div class="w-40 shrink-0">
              <SearchableSelect
                :model-value="editor.activeWidget.value.font || 'Neuzeit Book'"
                :options="fontSelectOptions"
                placeholder="Pilih Font..."
                search-placeholder="Cari atau ketik nama font..."
                trigger-class="h-6 w-full bg-slate-100 px-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-200/70 focus:bg-white focus:ring-1 focus:ring-sky-500"
                :trigger-style="{ fontFamily: formatCssFontFamily(editor.activeWidget.value.font || 'Neuzeit Book') }"
                :min-menu-width="250"
                :allow-custom="true"
                custom-prefix="Pakai font"
                title="Jenis Font"
                @change="(val) => editor.updateWidget(editor.activeWidget.value.id, { font: val }, true)"
              >
                <template #footer>
                  <div class="flex items-center justify-between gap-2 text-[10px]">
                    <button
                      v-if="localFontsSupported && !localFontsLoaded"
                      type="button"
                      :disabled="isLoadingLocalFonts"
                      class="font-semibold text-sky-700 hover:text-sky-900 disabled:opacity-50"
                      @click.stop="loadLocalFonts"
                    >
                      {{ isLoadingLocalFonts ? 'Memuat font laptop...' : '+ Muat Semua Font Laptop' }}
                    </button>
                    <span v-else-if="localFontsLoaded" class="font-medium text-emerald-700">
                      {{ localFontFamilies.length }} font laptop dimuat
                    </span>
                    <span v-else class="text-slate-400">
                      Ketik nama font jika belum ada
                    </span>
                    <span v-if="localFontsError" class="truncate text-rose-600">{{ localFontsError }}</span>
                  </div>
                </template>
              </SearchableSelect>
            </div>

            <label
              class="flex h-6 w-14 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
              title="Ukuran Font (pt)"
            >
              <ALargeSmall class="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="number"
                step="0.5"
                min="3"
                max="72"
                :value="editor.activeWidget.value.fontSize ?? 8"
                class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
                @input="(e) => handleNumericStyleInput('fontSize', e.target.value, 3)"
                @change="(e) => commitNumericStyleInput('fontSize', e.target.value, 3, 72, 8)"
              />
            </label>

            <div class="h-4 w-px bg-slate-200" />

            <!-- Horizontal Align (Left / Center / Right / Justify) -->
            <div class="flex items-center gap-0.5 rounded bg-slate-100 p-0.5">
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  !['center', 'right', 'justify'].includes(editor.activeWidget.value.textAlign)
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Kiri"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'left' }, true)"
              >
                <AlignLeft class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.textAlign === 'center'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Tengah"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'center' }, true)"
              >
                <AlignCenter class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.textAlign === 'right'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Kanan"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'right' }, true)"
              >
                <AlignRight class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.textAlign === 'justify'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Kiri-Kanan (Justify)"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'justify' }, true)"
              >
                <AlignJustify class="h-3 w-3" />
              </button>
            </div>

            <!-- Vertical Align -->
            <div class="flex items-center gap-0.5 rounded bg-slate-100 p-0.5">
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.alignItems === 'flex-start'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Atas"
                @click="editor.updateWidget(editor.activeWidget.value.id, { alignItems: 'flex-start' }, true)"
              >
                <AlignVerticalJustifyStart class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.alignItems === 'center' || !editor.activeWidget.value.alignItems
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Tengah Vertikal"
                @click="editor.updateWidget(editor.activeWidget.value.id, { alignItems: 'center' }, true)"
              >
                <AlignVerticalJustifyCenter class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.alignItems === 'flex-end'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Rata Bawah"
                @click="editor.updateWidget(editor.activeWidget.value.id, { alignItems: 'flex-end' }, true)"
              >
                <AlignVerticalJustifyEnd class="h-3 w-3" />
              </button>
            </div>

            <div class="h-4 w-px bg-slate-200" />

            <!-- Font Decoration (B / I / U / S ala Prima) -->
            <div class="flex items-center gap-0.5 rounded bg-slate-100 p-0.5">
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.fontWeight
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Bold"
                @click="editor.updateWidget(editor.activeWidget.value.id, { fontWeight: !editor.activeWidget.value.fontWeight }, true)"
              >
                <Bold class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.italic
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Italic / Miring"
                @click="editor.updateWidget(editor.activeWidget.value.id, { italic: !editor.activeWidget.value.italic }, true)"
              >
                <Italic class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.underline
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Garis Bawah (Underline)"
                @click="editor.updateWidget(editor.activeWidget.value.id, { underline: !editor.activeWidget.value.underline }, true)"
              >
                <Underline class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="flex h-5 w-6 items-center justify-center rounded transition"
                :class="
                  editor.activeWidget.value.strikethrough
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                "
                title="Coret (Strikethrough)"
                @click="editor.updateWidget(editor.activeWidget.value.id, { strikethrough: !editor.activeWidget.value.strikethrough }, true)"
              >
                <Strikethrough class="h-3 w-3" />
              </button>
            </div>
          </div>

          <div
            v-else-if="editor.activeWidget.value?.type === 'label-barcode'"
            class="flex items-center gap-2"
          >
            <div class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Type class="h-3.5 w-3.5 text-sky-600" />
              <span>Ukuran Teks Barcode:</span>
            </div>
            <input
              type="number"
              min="5"
              max="20"
              :value="editor.activeWidget.value.barcodeFontSize ?? 8"
              class="h-7 w-16 rounded border border-slate-300 px-2 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
              @input="(e) => editor.updateWidget(editor.activeWidget.value.id, { barcodeFontSize: Number(e.target.value) || 8 }, false)"
              @change="editor.pushHistory()"
            />
            <span class="text-[11px] text-slate-400">pt</span>
          </div>

          <div v-else class="flex w-full items-center justify-between gap-2 text-[11px] text-slate-500">
            <div class="flex items-center gap-1.5">
              <Type class="h-3.5 w-3.5 text-slate-400" />
              <span>Pilih elemen di kanvas atau panel Layer untuk mengedit properti.</span>
            </div>
            <span class="hidden sm:inline-flex items-center rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              {{ editor.page.value.widthMm }} × {{ editor.page.value.heightMm }} mm · {{ editor.page.value.printMode }}
            </span>
          </div>
        </div>

        <DesignCanvas
          :page="editor.page.value"
          :widgets="editor.sortedWidgets.value"
          :selected-id="editor.selectedId.value"
          :selected-ids="editor.selectedIds.value"
          :zoom="editor.zoom.value"
          :show-grid="editor.showGrid.value"
          :snap-to-grid="editor.snapToGrid.value"
          :grid-size-mm="editor.gridSizeMm.value"
          :dynamic-sample-by-model="editor.dynamicSampleByModel.value"
          :preview-with-sample="editor.previewWithSample.value"
          @select="(id, opts) => editor.selectWidget(id, opts)"
          @select-multiple="(ids, primary) => editor.selectMultipleWidgets(ids, primary)"
          @select-all="editor.selectAllWidgets()"
          @update-widget="(id, patch, commit) => editor.updateWidget(id, patch, commit)"
          @update-widgets-batch="(map, commit) => editor.updateWidgetsBatch(map, commit)"
          @commit-history="editor.pushHistory()"
          @delete-selected="editor.deleteWidget()"
          @duplicate-selected="editor.duplicateSelected()"
          @undo="editor.undo()"
          @redo="editor.redo()"
          @zoom-in="editor.zoom.value = Math.min(6, Number((editor.zoom.value + 0.25).toFixed(2)))"
          @zoom-out="editor.zoom.value = Math.max(0.25, Number((editor.zoom.value - 0.25).toFixed(2)))"
          @zoom-reset="editor.zoom.value = 2"
          @set-zoom="(val) => (editor.zoom.value = val)"
          @toggle-grid="editor.showGrid.value = !editor.showGrid.value"
          @toggle-snap="editor.snapToGrid.value = !editor.snapToGrid.value"
          @toggle-preview="editor.previewWithSample.value = !editor.previewWithSample.value"
        />
      </div>

      <PropertiesPanel
        :page="editor.page.value"
        :template-id="editor.currentTemplateId.value"
        :is-dirty="editor.isDirty.value"
        :active-widget="editor.activeWidget.value"
        :models="editor.models.value"
        :models-loading="editor.modelsLoading.value"
        :model-fields-cache="editor.modelFieldsCache.value"
        :model-fields-loading="editor.modelFieldsLoading.value"
        :selected-sample-record-ids="editor.selectedSampleRecordIds.value"
        :check-sample-record="editor.checkSampleRecord"
        @update-page="handleUpdatePage"
        @update-widget="(id, patch, commit) => editor.updateWidget(id, patch, commit)"
        @commit-history="editor.pushHistory()"
        @duplicate="editor.duplicateSelected()"
        @delete="editor.deleteWidget()"
        @refresh-models="editor.fetchModels(true)"
        @select-sample-record="(model, recId) => editor.setSampleRecordId(model, recId)"
      />
    </main>

    <!-- Template Browser Modal -->
    <TemplateBrowserModal
      :open="browserOpen"
      :current-template-id="editor.currentTemplateId.value"
      :is-dirty="editor.isDirty.value"
      @close="browserOpen = false"
      @select="(tpl) => editor.loadFromTemplateRecord(tpl)"
      @notify="(msg, type) => editor.notify(msg, type)"
    />

    <!-- API Endpoint Modal -->
    <div
      v-if="endpointModalOpen"
      class="fixed inset-0 z-[9990] flex items-center justify-center bg-slate-900/60 p-4"
      @click.self="endpointModalOpen = false"
    >
      <div class="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
        <div class="mb-3 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Server class="h-4 w-4 text-sky-600" />
            <h3 class="text-sm font-bold text-slate-800">Konfigurasi Endpoint API Worklist</h3>
          </div>
          <button type="button" class="rounded p-1 text-slate-400 hover:bg-slate-100" @click="endpointModalOpen = false">
            <X class="h-4 w-4" />
          </button>
        </div>
        <input
          v-model="endpointInput"
          type="url"
          placeholder="http://127.0.0.1:8000"
          class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
        />
        <p class="mt-1.5 text-[11px] text-slate-500">
          Target route: <code>{URL}/api/inventaris/label/*</code>
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button type="button" class="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700" @click="endpointModalOpen = false">
            Batal
          </button>
          <button type="button" class="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500" @click="handleSaveEndpoint">
            Simpan &amp; Muat Ulang
          </button>
        </div>
      </div>
    </div>

    <!-- JSON Inspector Modal -->
    <div
      v-if="jsonModalOpen"
      class="fixed inset-0 z-[9990] flex items-center justify-center bg-slate-900/60 p-4"
      @click.self="jsonModalOpen = false"
    >
      <div class="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl bg-slate-900 text-slate-100 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">
            Payload Tersimpan (DOM/SVG Schema v2 · mm)
          </h3>
          <button type="button" class="rounded p-1 text-slate-400 hover:bg-slate-800" @click="jsonModalOpen = false">
            <X class="h-4 w-4" />
          </button>
        </div>
        <pre class="flex-1 overflow-auto p-4 text-[11px] leading-relaxed text-emerald-300">{{ JSON.stringify(editor.serializePayload(), null, 2) }}</pre>
      </div>
    </div>

    <!-- Toasts -->
    <div class="pointer-events-none fixed right-4 bottom-4 z-[9995] flex flex-col gap-2">
      <div
        v-for="t in editor.toasts.value"
        :key="t.id"
        class="pointer-events-auto rounded-lg px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        :class="{
          'bg-emerald-600': t.type === 'success',
          'bg-rose-600': t.type === 'error',
          'bg-amber-600': t.type === 'warning',
          'bg-slate-800': t.type === 'info',
        }"
      >
        {{ t.message }}
      </div>
    </div>
  </div>
</template>
