<script setup>
import { onMounted, ref } from 'vue'
import { X, Server, Type, Bold, AlignLeft, AlignCenter, AlignRight } from 'lucide-vue-next'
import { getApiUrl, isAuthenticated, labelApi, setApiUrl } from '@/services/api'
import { AVAILABLE_FONTS } from '@/constants/erpWidgets'
import { useLabelEditor } from '@/composables/useLabelEditor'
import LoginView from './components/LoginView.vue'
import EditorHeader from './components/EditorHeader.vue'
import LeftToolkit from './components/LeftToolkit.vue'
import DesignCanvas from './components/DesignCanvas.vue'
import PropertiesPanel from './components/PropertiesPanel.vue'
import TemplateBrowserModal from './components/TemplateBrowserModal.vue'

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
      :zoom="editor.zoom.value"
      :show-grid="editor.showGrid.value"
      :preview-with-sample="editor.previewWithSample.value"
      :api-url="currentApiUrl"
      :user="currentUser"
      @new-template="editor.newBlankTemplate()"
      @open-browser="browserOpen = true"
      @save="editor.saveCurrentTemplate(false)"
      @save-as="editor.saveCurrentTemplate(true)"
      @undo="editor.undo()"
      @redo="editor.redo()"
      @zoom-in="editor.zoom.value = Math.min(4, Number((editor.zoom.value + 0.25).toFixed(2)))"
      @zoom-out="editor.zoom.value = Math.max(0.75, Number((editor.zoom.value - 0.25).toFixed(2)))"
      @toggle-grid="editor.showGrid.value = !editor.showGrid.value"
      @toggle-preview="editor.previewWithSample.value = !editor.previewWithSample.value"
      @open-endpoint="endpointInput = currentApiUrl; endpointModalOpen = true"
      @inspect-json="jsonModalOpen = true"
      @logout="handleLogout"
    />

    <main class="flex min-h-0 flex-1 overflow-hidden">
      <LeftToolkit
        :widgets="editor.widgets.value"
        :selected-id="editor.selectedId.value"
        :presets="editor.presets.value"
        @add-widget="(type) => editor.addWidget(type)"
        @select="(id) => editor.selectWidget(id)"
        @move-layer="(id, dir) => editor.moveLayer(id, dir)"
        @delete-widget="(id) => editor.deleteWidget(id)"
        @toggle-visible="handleToggleVisible"
        @toggle-lock="handleToggleLock"
        @apply-preset="(p) => editor.applyPreset(p)"
      />

      <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
        <!-- Quick Typography Bar -->
        <div class="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 text-xs">
          <div
            v-if="editor.activeWidget.value?.type === 'label-txt'"
            class="flex flex-wrap items-center gap-2"
          >
            <div class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Type class="h-3.5 w-3.5 text-sky-600" />
              <span>Font:</span>
            </div>
            <select
              :value="editor.activeWidget.value.font || 'Neuzeit Book'"
              class="h-7 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
              :style="{ fontFamily: editor.activeWidget.value.font || 'Neuzeit Book' }"
              @change="(e) => editor.updateWidget(editor.activeWidget.value.id, { font: e.target.value }, true)"
            >
              <option
                v-for="f in AVAILABLE_FONTS"
                :key="f.value"
                :value="f.value"
                :style="{ fontFamily: f.value }"
              >
                {{ f.label }}
              </option>
            </select>

            <div class="flex items-center gap-1">
              <span class="text-[11px] font-semibold text-slate-600">Size:</span>
              <input
                type="number"
                step="0.5"
                min="3"
                max="72"
                :value="editor.activeWidget.value.fontSize ?? 8"
                class="h-7 w-16 rounded border border-slate-300 px-2 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
                @input="(e) => editor.updateWidget(editor.activeWidget.value.id, { fontSize: Number(e.target.value) || 6 }, false)"
                @change="editor.pushHistory()"
              />
              <span class="text-[11px] text-slate-400">pt</span>
            </div>

            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded border transition"
              :class="
                editor.activeWidget.value.fontWeight
                  ? 'border-sky-500 bg-sky-50 text-sky-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              "
              title="Bold"
              @click="editor.updateWidget(editor.activeWidget.value.id, { fontWeight: !editor.activeWidget.value.fontWeight }, true)"
            >
              <Bold class="h-3.5 w-3.5" />
            </button>

            <div class="flex items-center overflow-hidden rounded border border-slate-200">
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center transition"
                :class="(editor.activeWidget.value.textAlign || 'left') === 'left' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'"
                title="Rata Kiri"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'left' }, true)"
              >
                <AlignLeft class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center border-x border-slate-200 transition"
                :class="editor.activeWidget.value.textAlign === 'center' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'"
                title="Rata Tengah"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'center' }, true)"
              >
                <AlignCenter class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center transition"
                :class="editor.activeWidget.value.textAlign === 'right' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'"
                title="Rata Kanan"
                @click="editor.updateWidget(editor.activeWidget.value.id, { textAlign: 'right' }, true)"
              >
                <AlignRight class="h-3.5 w-3.5" />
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

          <div v-else class="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Type class="h-3.5 w-3.5 text-slate-400" />
            <span>Klik elemen <strong>Text</strong> di kanvas atau panel Layer sebelah kiri untuk memilih <strong>Jenis Font</strong> &amp; <strong>Ukuran Font</strong>.</span>
          </div>
        </div>

        <DesignCanvas
          :page="editor.page.value"
          :widgets="editor.sortedWidgets.value"
          :selected-id="editor.selectedId.value"
          :zoom="editor.zoom.value"
          :show-grid="editor.showGrid.value"
          :snap-to-grid="editor.snapToGrid.value"
          :grid-size-mm="editor.gridSizeMm.value"
          :sample-flat="editor.sampleFlat.value"
          :preview-with-sample="editor.previewWithSample.value"
          @select="(id) => editor.selectWidget(id)"
          @update-widget="(id, patch, commit) => editor.updateWidget(id, patch, commit)"
          @commit-history="editor.pushHistory()"
          @delete-selected="editor.deleteWidget()"
          @duplicate-selected="editor.duplicateSelected()"
          @undo="editor.undo()"
          @redo="editor.redo()"
        />
      </div>

      <PropertiesPanel
        :page="editor.page.value"
        :active-widget="editor.activeWidget.value"
        :variable-groups="editor.variableGroups.value"
        @update-page="handleUpdatePage"
        @update-widget="(id, patch, commit) => editor.updateWidget(id, patch, commit)"
        @commit-history="editor.pushHistory()"
        @duplicate="editor.duplicateSelected()"
        @delete="editor.deleteWidget()"
      />
    </main>

    <!-- Template Browser Modal -->
    <TemplateBrowserModal
      :open="browserOpen"
      @close="browserOpen = false"
      @select="(tpl) => editor.loadFromTemplateRecord(tpl)"
      @notify="(msg, type) => editor.notify(msg, type)"
    />

    <!-- API Endpoint Modal -->
    <div
      v-if="endpointModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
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
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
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
    <div class="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2">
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
