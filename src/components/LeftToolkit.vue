<script setup>
import { computed, ref } from 'vue'
import {
  Type,
  Barcode,
  QrCode,
  Minus,
  Square,
  ImagePlus,
  Stamp,
  Layers,
  ChevronUp,
  ChevronDown,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  LayoutTemplate,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'
import { WIDGET_CATALOG } from '@/constants/erpWidgets'

const props = defineProps({
  widgets: { type: Array, required: true },
  selectedId: { type: String, default: null },
  selectedIds: { type: Array, default: () => [] },
  presets: { type: Array, default: () => [] },
})

const emit = defineEmits([
  'add-widget',
  'select',
  'move-layer',
  'delete-widget',
  'toggle-visible',
  'toggle-lock',
  'apply-preset',
])

const isCollapsed = ref(false)
const activeTab = ref('layer')

const orderedLayers = computed(() =>
  [...props.widgets].sort((a, b) => (b.z ?? 0) - (a.z ?? 0)),
)

const isLayerSelected = (id) =>
  props.selectedIds?.length ? props.selectedIds.includes(id) : props.selectedId === id

const handleLayerClick = (event, id) => {
  emit('select', id, {
    toggle: event.ctrlKey || event.metaKey,
    range: event.shiftKey,
    orderedIds: orderedLayers.value.map((w) => w.id),
  })
}

const iconMap = {
  'label-txt': Type,
  'label-barcode': Barcode,
  'label-qrcode': QrCode,
  'label-border': Minus,
  'label-container': Square,
  'label-image': ImagePlus,
  'label-pic': Stamp,
}

const shortLabelMap = {
  'label-txt': 'Teks',
  'label-barcode': 'Barcode',
  'label-qrcode': 'QR Code',
  'label-border': 'Garis',
  'label-container': 'Kotak',
  'label-image': 'Gambar',
  'label-pic': 'Logo',
}
</script>

<template>
  <!-- Mode Rail Minimalis (untuk layar kecil / fokus kanvas) -->
  <aside
    v-if="isCollapsed"
    class="flex w-11 shrink-0 flex-col items-center gap-1.5 border-r border-slate-200 bg-white py-2"
  >
    <button
      type="button"
      class="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      title="Buka panel Elemen & Layer"
      @click="isCollapsed = false"
    >
      <PanelLeftOpen class="h-4 w-4" />
    </button>

    <div class="my-0.5 h-px w-6 bg-slate-200" />

    <button
      v-for="item in WIDGET_CATALOG"
      :key="`rail-${item.type}`"
      type="button"
      class="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-600"
      :title="`Tambah ${item.title}: ${item.description}`"
      @click="emit('add-widget', item.type)"
    >
      <component :is="iconMap[item.type]" class="h-4 w-4" />
    </button>
  </aside>

  <!-- Panel Minimalis Terbuka -->
  <aside
    v-else
    class="flex w-52 shrink-0 flex-col border-r border-slate-200 bg-white select-none"
  >
    <!-- Header & Elemen Label -->
    <div class="border-b border-slate-200 px-2.5 pt-2 pb-2.5">
      <div class="mb-1.5 flex items-center justify-between">
        <span class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          Elemen
        </span>
        <button
          type="button"
          class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="Kecilkan panel (mode ikon)"
          @click="isCollapsed = true"
        >
          <PanelLeftClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="grid grid-cols-2 gap-1">
        <button
          v-for="item in WIDGET_CATALOG"
          :key="item.type"
          type="button"
          class="flex items-center gap-1.5 rounded border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-left text-[11px] font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 active:scale-[0.98]"
          :title="`${item.title} — ${item.description}`"
          @click="emit('add-widget', item.type)"
        >
          <component :is="iconMap[item.type]" class="h-3.5 w-3.5 shrink-0 text-sky-600" />
          <span class="truncate">{{ shortLabelMap[item.type] || item.title }}</span>
        </button>
      </div>
    </div>

    <!-- Tab Switcher: Layer | Preset -->
    <div class="flex items-center gap-1 border-b border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
      <button
        type="button"
        class="flex flex-1 items-center justify-center gap-1 rounded py-1 text-[11px] font-semibold transition"
        :class="
          activeTab === 'layer'
            ? 'bg-white text-slate-800 shadow-2xs ring-1 ring-slate-200'
            : 'text-slate-500 hover:text-slate-700'
        "
        @click="activeTab = 'layer'"
      >
        <Layers class="h-3 w-3" />
        <span>Layer ({{ widgets.length }})</span>
      </button>

      <button
        v-if="presets.length > 0"
        type="button"
        class="flex flex-1 items-center justify-center gap-1 rounded py-1 text-[11px] font-semibold transition"
        :class="
          activeTab === 'preset'
            ? 'bg-white text-slate-800 shadow-2xs ring-1 ring-slate-200'
            : 'text-slate-500 hover:text-slate-700'
        "
        @click="activeTab = 'preset'"
      >
        <LayoutTemplate class="h-3 w-3" />
        <span>Preset</span>
      </button>
    </div>

    <!-- Tab Content: Layer -->
    <div v-if="activeTab === 'layer' || presets.length === 0" class="flex min-h-0 flex-1 flex-col p-2">
      <div
        v-if="widgets.length === 0"
        class="rounded border border-dashed border-slate-200 px-3 py-5 text-center text-[11px] leading-relaxed text-slate-400"
      >
        Pilih elemen di atas untuk mulai mendesain.
      </div>

      <div v-else class="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        <div
          v-for="w in orderedLayers"
          :key="`layer-${w.id}`"
          class="group flex cursor-pointer items-center justify-between gap-1 rounded border px-1.5 py-1 text-[11px] transition"
          :class="
            isLayerSelected(w.id)
              ? 'border-sky-500 bg-sky-50 text-sky-900'
              : 'border-transparent bg-slate-50/70 text-slate-700 hover:border-slate-200 hover:bg-white'
          "
          :title="`${w.type === 'label-txt' && w.sources === 'static' ? (w.text || w.name) : (w.variable || w.name)} (Ctrl/Shift+Klik untuk pilih banyak)`"
          @click="(e) => handleLayerClick(e, w.id)"
        >
          <div class="flex min-w-0 flex-1 items-center gap-1.5">
            <component :is="iconMap[w.type]" class="h-3 w-3 shrink-0 text-slate-400" />
            <span
              class="truncate font-medium"
              :class="{ 'opacity-45 line-through': w.visible === false }"
            >
              {{ w.type === 'label-txt' && w.sources === 'static' ? (w.text || w.name) : (w.variable || w.name) }}
            </span>
          </div>

          <!-- Aksi layer ringkas: tampil penuh saat hover/selected, indikator Lock/Hidden tetap tampil -->
          <div class="flex shrink-0 items-center" @click.stop>
            <div
              class="flex items-center gap-0.5 transition-opacity"
              :class="
                isLayerSelected(w.id)
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              "
            >
              <button
                type="button"
                class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                title="Naikkan layer"
                @click="emit('move-layer', w.id, 'up')"
              >
                <ChevronUp class="h-3 w-3" />
              </button>
              <button
                type="button"
                class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                title="Turunkan layer"
                @click="emit('move-layer', w.id, 'down')"
              >
                <ChevronDown class="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              class="rounded p-0.5 text-slate-400 transition-opacity hover:bg-slate-200 hover:text-slate-700"
              :class="
                w.visible === false || isLayerSelected(w.id)
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              "
              :title="w.visible === false ? 'Tampilkan' : 'Sembunyikan'"
              @click="emit('toggle-visible', w.id)"
            >
              <EyeOff v-if="w.visible === false" class="h-3 w-3 text-amber-600" />
              <Eye v-else class="h-3 w-3" />
            </button>

            <button
              type="button"
              class="rounded p-0.5 text-slate-400 transition-opacity hover:bg-slate-200 hover:text-slate-700"
              :class="
                w.locked || isLayerSelected(w.id)
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              "
              :title="w.locked ? 'Buka kunci' : 'Kunci posisi'"
              @click="emit('toggle-lock', w.id)"
            >
              <Lock v-if="w.locked" class="h-3 w-3 text-amber-600" />
              <Unlock v-else class="h-3 w-3" />
            </button>

            <button
              type="button"
              class="rounded p-0.5 text-slate-400 transition-opacity hover:bg-rose-100 hover:text-rose-600"
              :class="
                isLayerSelected(w.id)
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              "
              title="Hapus elemen"
              @click="emit('delete-widget', w.id)"
            >
              <Trash2 class="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Tab Content: Preset Ukuran Cepat -->
    <div v-else class="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
      <button
        v-for="p in presets"
        :key="p.id"
        type="button"
        class="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50/70"
        @click="emit('apply-preset', p)"
      >
        <div class="truncate text-[11px] font-semibold text-slate-800">
          {{ p.nama }}
        </div>
        <div class="text-[10px] text-slate-500">
          {{ p.lebar_mm }} × {{ p.tinggi_mm }} mm · {{ p.tipe }}
        </div>
      </button>
    </div>
  </aside>
</template>
