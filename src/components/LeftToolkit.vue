<script setup>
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
} from 'lucide-vue-next'
import { WIDGET_CATALOG } from '@/constants/erpWidgets'

defineProps({
  widgets: { type: Array, required: true },
  selectedId: { type: String, default: null },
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

const iconMap = {
  'label-txt': Type,
  'label-barcode': Barcode,
  'label-qrcode': QrCode,
  'label-border': Minus,
  'label-container': Square,
  'label-image': ImagePlus,
  'label-pic': Stamp,
}
</script>

<template>
  <aside class="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
    <!-- 7 ERP Elements -->
    <div class="border-b border-slate-200 p-3">
      <h2 class="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
        Elemen Label (ERP)
      </h2>
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="item in WIDGET_CATALOG"
          :key="item.type"
          type="button"
          class="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700"
          :title="item.description"
          @click="emit('add-widget', item.type)"
        >
          <component :is="iconMap[item.type]" class="h-4 w-4 shrink-0 text-sky-600" />
          <span class="truncate">{{ item.title }}</span>
        </button>
      </div>
    </div>

    <!-- Quick Presets -->
    <div v-if="presets.length > 0" class="border-b border-slate-200 p-3">
      <div class="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
        <LayoutTemplate class="h-3.5 w-3.5" />
        <span>Preset Ukuran Cepat</span>
      </div>
      <div class="max-h-36 space-y-1 overflow-y-auto pr-0.5">
        <button
          v-for="p in presets"
          :key="p.id"
          type="button"
          class="w-full rounded-md border border-slate-200 px-2 py-1.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50"
          @click="emit('apply-preset', p)"
        >
          <div class="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-800">
            <span class="truncate">{{ p.nama }}</span>
          </div>
          <div class="text-[10px] text-slate-500">
            {{ p.lebar_mm }}x{{ p.tinggi_mm }}mm · {{ p.tipe }}
          </div>
        </button>
      </div>
    </div>

    <!-- Layers -->
    <div class="flex min-h-0 flex-1 flex-col p-3">
      <div class="mb-2 flex items-center justify-between">
        <div class="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          <Layers class="h-3.5 w-3.5" />
          <span>Layer ({{ widgets.length }})</span>
        </div>
      </div>

      <div v-if="widgets.length === 0" class="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
        Klik elemen di atas untuk mulai mendesain label.
      </div>

      <div v-else class="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        <div
          v-for="w in [...widgets].sort((a, b) => (b.z ?? 0) - (a.z ?? 0))"
          :key="`layer-${w.id}`"
          class="flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-xs transition cursor-pointer"
          :class="
            w.id === selectedId
              ? 'border-sky-500 bg-sky-50 text-sky-900'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          "
          @click="emit('select', w.id)"
        >
          <div class="flex min-w-0 flex-1 items-center gap-1.5">
            <component :is="iconMap[w.type]" class="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span class="truncate font-medium">
              {{ w.type === 'label-txt' && w.sources === 'static' ? (w.text || w.name) : (w.variable || w.name) }}
            </span>
          </div>

          <div class="flex shrink-0 items-center gap-0.5" @click.stop>
            <button
              type="button"
              class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              title="Naikkan layer"
              @click="emit('move-layer', w.id, 'up')"
            >
              <ChevronUp class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              title="Turunkan layer"
              @click="emit('move-layer', w.id, 'down')"
            >
              <ChevronDown class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              :title="w.visible === false ? 'Tampilkan' : 'Sembunyikan'"
              @click="emit('toggle-visible', w.id)"
            >
              <EyeOff v-if="w.visible === false" class="h-3.5 w-3.5 text-amber-600" />
              <Eye v-else class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              :title="w.locked ? 'Buka kunci' : 'Kunci posisi'"
              @click="emit('toggle-lock', w.id)"
            >
              <Lock v-if="w.locked" class="h-3.5 w-3.5 text-amber-600" />
              <Unlock v-else class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-0.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
              title="Hapus elemen"
              @click="emit('delete-widget', w.id)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>
