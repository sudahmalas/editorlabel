<script setup>
import { computed } from 'vue'
import { Copy, Trash2, Upload } from 'lucide-vue-next'
import { AVAILABLE_FONTS, TEMPLATE_TYPES } from '@/constants/erpWidgets'

const props = defineProps({
  page: { type: Object, required: true },
  activeWidget: { type: Object, default: null },
  variableGroups: { type: Array, default: () => [] },
})

const emit = defineEmits(['update-page', 'update-widget', 'commit-history', 'duplicate', 'delete'])

const setPageField = (key, val) => {
  emit('update-page', { [key]: val })
}

const setWidgetField = (key, val, commit = true) => {
  if (!props.activeWidget) return
  emit('update-widget', props.activeWidget.id, { [key]: val }, commit)
}

const filteredVariableGroups = computed(() => {
  const widgetType = props.activeWidget?.type
  const widgetKind =
    widgetType === 'label-barcode'
      ? 'barcode'
      : widgetType === 'label-qrcode'
        ? 'qrcode'
        : 'text'

  return props.variableGroups.map((grp) => ({
    ...grp,
    variables: (grp.variables || []).map((v) => ({
      ...v,
      isRecommended: !v.recommended_widgets || v.recommended_widgets.includes(widgetKind),
    })),
  }))
})

const handleFileUpload = (event) => {
  const file = event.target.files?.[0]
  if (!file || !props.activeWidget) return
  const reader = new FileReader()
  reader.onload = () => {
    setWidgetField('src', String(reader.result || ''), true)
  }
  reader.readAsDataURL(file)
}
</script>

<template>
  <aside class="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white p-3.5">
    <!-- PAGE SETTINGS -->
    <div v-if="!activeWidget" class="space-y-3">
      <div class="border-b border-slate-200 pb-2">
        <h2 class="text-xs font-bold tracking-wider text-slate-700 uppercase">
          Pengaturan Halaman Label
        </h2>
        <p class="text-[11px] text-slate-400">Pilih elemen di kanvas untuk mengubah propertinya.</p>
      </div>

      <div>
        <label class="mb-1 block text-[11px] font-semibold text-slate-600">Nama Template *</label>
        <input
          type="text"
          :value="page.title"
          class="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
          @input="(e) => setPageField('title', e.target.value)"
        />
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Tipe</label>
          <select
            :value="page.tipe"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            @change="(e) => setPageField('tipe', e.target.value)"
          >
            <option v-for="t in TEMPLATE_TYPES" :key="t.value" :value="t.value">
              {{ t.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Kategori</label>
          <input
            type="text"
            :value="page.kategori"
            placeholder="inventaris_sn / gelang_dewasa"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            @input="(e) => setPageField('kategori', e.target.value)"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Lebar (mm)</label>
          <input
            type="number"
            min="5"
            max="500"
            :value="page.widthMm"
            class="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            @input="(e) => setPageField('widthMm', Number(e.target.value) || 5)"
          />
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Tinggi (mm)</label>
          <input
            type="number"
            min="5"
            max="500"
            :value="page.heightMm"
            class="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            @input="(e) => setPageField('heightMm', Number(e.target.value) || 5)"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Orientasi</label>
          <select
            :value="page.printMode"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            @change="(e) => setPageField('printMode', e.target.value)"
          >
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Warna Latar</label>
          <div class="flex items-center gap-1.5">
            <input
              type="color"
              :value="page.backgroundColor"
              class="h-8 w-10 cursor-pointer rounded border border-slate-300 p-0.5"
              @input="(e) => setPageField('backgroundColor', e.target.value)"
            />
            <input
              type="text"
              :value="page.backgroundColor"
              class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
              @input="(e) => setPageField('backgroundColor', e.target.value)"
            />
          </div>
        </div>
      </div>

      <div>
        <label class="mb-1 block text-[11px] font-semibold text-slate-600">Deskripsi</label>
        <textarea
          rows="2"
          :value="page.deskripsi"
          placeholder="Catatan pemakaian label..."
          class="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
          @input="(e) => setPageField('deskripsi', e.target.value)"
        />
      </div>

      <label class="flex items-center gap-2 text-xs text-slate-700">
        <input
          type="checkbox"
          :checked="page.isActive !== false"
          @change="(e) => setPageField('isActive', e.target.checked)"
        />
        <span>Template Aktif</span>
      </label>
    </div>

    <!-- ACTIVE ELEMENT PROPERTIES -->
    <div v-else class="space-y-3">
      <div class="flex items-center justify-between border-b border-slate-200 pb-2">
        <div>
          <h2 class="text-xs font-bold tracking-wider text-slate-700 uppercase">
            {{ activeWidget.name || activeWidget.type }}
          </h2>
          <p class="text-[10px] text-slate-400">{{ activeWidget.type }}</p>
        </div>
        <div class="flex items-center gap-1">
          <button
            type="button"
            class="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
            title="Duplikat elemen (Ctrl+D)"
            @click="emit('duplicate')"
          >
            <Copy class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="rounded-md border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
            title="Hapus elemen (Del)"
            @click="emit('delete')"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <!-- Geometry in mm -->
      <div class="grid grid-cols-4 gap-1.5">
        <div>
          <label class="mb-0.5 block text-[10px] font-semibold text-slate-500">X (mm)</label>
          <input
            type="number"
            step="0.5"
            :value="activeWidget.leftMm"
            class="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
            @input="(e) => setWidgetField('leftMm', Number(e.target.value) || 0, false)"
            @change="emit('commit-history')"
          />
        </div>
        <div>
          <label class="mb-0.5 block text-[10px] font-semibold text-slate-500">Y (mm)</label>
          <input
            type="number"
            step="0.5"
            :value="activeWidget.topMm"
            class="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
            @input="(e) => setWidgetField('topMm', Number(e.target.value) || 0, false)"
            @change="emit('commit-history')"
          />
        </div>
        <div>
          <label class="mb-0.5 block text-[10px] font-semibold text-slate-500">W (mm)</label>
          <input
            type="number"
            step="0.5"
            min="1"
            :value="activeWidget.widthMm"
            class="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
            @input="(e) => setWidgetField('widthMm', Math.max(1, Number(e.target.value) || 1), false)"
            @change="emit('commit-history')"
          />
        </div>
        <div>
          <label class="mb-0.5 block text-[10px] font-semibold text-slate-500">H (mm)</label>
          <input
            type="number"
            step="0.5"
            min="0.5"
            :value="activeWidget.heightMm"
            class="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
            @input="(e) => setWidgetField('heightMm', Math.max(0.5, Number(e.target.value) || 0.5), false)"
            @change="emit('commit-history')"
          />
        </div>
      </div>

      <!-- Rotation -->
      <div>
        <label class="mb-1 block text-[11px] font-semibold text-slate-600">Rotasi</label>
        <div class="grid grid-cols-4 gap-1">
          <button
            v-for="deg in ['0', '90', '180', '270']"
            :key="deg"
            type="button"
            class="rounded border py-1 text-xs font-medium transition"
            :class="
              String(activeWidget.rotate || '0') === deg
                ? 'border-sky-500 bg-sky-50 text-sky-700'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            "
            @click="setWidgetField('rotate', deg)"
          >
            {{ deg }}°
          </button>
        </div>
      </div>

      <!-- DATA SOURCE (Text / Barcode / QR) -->
      <template v-if="['label-txt', 'label-barcode', 'label-qrcode'].includes(activeWidget.type)">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Sumber Data</label>
          <select
            :value="activeWidget.sources"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
            @change="(e) => setWidgetField('sources', e.target.value)"
          >
            <option value="static">Static (Teks Tetap)</option>
            <option value="variable">Variable (Terstruktur Backend)</option>
            <option value="custom">Custom Key / Manual</option>
          </select>
        </div>

        <div v-if="activeWidget.sources === 'static'">
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Teks / Nilai</label>
          <textarea
            rows="2"
            :value="activeWidget.text"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
            @input="(e) => setWidgetField('text', e.target.value, false)"
            @change="emit('commit-history')"
          />
        </div>

        <div v-else-if="activeWidget.sources === 'variable'">
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Pilih Variabel</label>
          <select
            :value="activeWidget.variable"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
            @change="(e) => setWidgetField('variable', e.target.value)"
          >
            <option value="">-- Pilih Field --</option>
            <optgroup
              v-for="grp in filteredVariableGroups"
              :key="grp.group"
              :label="grp.label"
            >
              <option
                v-for="v in grp.variables"
                :key="`${grp.group}-${v.key}`"
                :value="v.key"
              >
                {{ v.label }} ({{ v.key }})
              </option>
            </optgroup>
          </select>
        </div>

        <div v-else>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Key Variabel (Dot Path)</label>
          <input
            type="text"
            :value="activeWidget.variable"
            placeholder="mis. serial_number / no_rm / asset.nama"
            class="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
            @input="(e) => setWidgetField('variable', e.target.value, false)"
            @change="emit('commit-history')"
          />
        </div>
      </template>

      <!-- TEXT PROPERTIES (ERP parity) -->
      <template v-if="activeWidget.type === 'label-txt'">
        <div class="space-y-2 rounded-md border border-sky-100 bg-sky-50/40 p-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-700">Jenis Font</label>
            <select
              :value="activeWidget.font || 'Neuzeit Book'"
              class="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
              :style="{ fontFamily: activeWidget.font || 'Neuzeit Book' }"
              @change="(e) => setWidgetField('font', e.target.value)"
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
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-700">Ukuran Font (pt)</label>
              <input
                type="number"
                step="0.5"
                min="3"
                max="72"
                :value="activeWidget.fontSize ?? 8"
                class="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-sky-500 focus:outline-none"
                @input="(e) => setWidgetField('fontSize', Number(e.target.value) || 6, false)"
                @change="emit('commit-history')"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-700">Line Height</label>
              <input
                type="number"
                step="0.05"
                min="0.7"
                max="3"
                :value="activeWidget.lineHeight ?? 1.15"
                class="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-sky-500 focus:outline-none"
                @input="(e) => setWidgetField('lineHeight', Number(e.target.value) || 1, false)"
                @change="emit('commit-history')"
              />
            </div>
          </div>
        </div>

        <div v-if="activeWidget.sources !== 'static'" class="space-y-2 rounded-md bg-slate-50 p-2">
          <div class="grid grid-cols-3 gap-1.5">
            <div>
              <label class="mb-0.5 block text-[10px] text-slate-500">Prefix</label>
              <input
                type="text"
                :value="activeWidget.prefix"
                class="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                @input="(e) => setWidgetField('prefix', e.target.value, false)"
                @change="emit('commit-history')"
              />
            </div>
            <div>
              <label class="mb-0.5 block text-[10px] text-slate-500">Separator</label>
              <input
                type="text"
                :value="activeWidget.separator"
                class="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                @input="(e) => setWidgetField('separator', e.target.value, false)"
                @change="emit('commit-history')"
              />
            </div>
            <div>
              <label class="mb-0.5 block text-[10px] text-slate-500">Suffix</label>
              <input
                type="text"
                :value="activeWidget.suffix"
                class="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                @input="(e) => setWidgetField('suffix', e.target.value, false)"
                @change="emit('commit-history')"
              />
            </div>
          </div>

          <div class="flex items-center gap-2">
            <label class="flex items-center gap-1.5 text-[11px] text-slate-700">
              <input
                type="checkbox"
                :checked="!!activeWidget.date"
                @change="(e) => setWidgetField('date', e.target.checked)"
              />
              <span>Format Tanggal</span>
            </label>
            <input
              v-if="activeWidget.date"
              type="text"
              :value="activeWidget.format"
              placeholder="dd/MM/yyyy"
              class="flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
              @input="(e) => setWidgetField('format', e.target.value, false)"
              @change="emit('commit-history')"
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Perataan H</label>
            <select
              :value="activeWidget.textAlign"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('textAlign', e.target.value)"
            >
              <option value="left">Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Kanan</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Perataan V</label>
            <select
              :value="activeWidget.alignItems"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('alignItems', e.target.value)"
            >
              <option value="flex-start">Atas</option>
              <option value="center">Tengah</option>
              <option value="flex-end">Bawah</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Warna Teks</label>
            <input
              type="color"
              :value="activeWidget.color || '#000000'"
              class="h-7 w-full cursor-pointer rounded border border-slate-300 p-0.5"
              @input="(e) => setWidgetField('color', e.target.value)"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Latar</label>
            <div class="flex gap-1">
              <input
                type="color"
                :value="activeWidget.bgcolor === 'transparent' ? '#ffffff' : (activeWidget.bgcolor || '#ffffff')"
                class="h-7 w-12 cursor-pointer rounded border border-slate-300 p-0.5"
                @input="(e) => setWidgetField('bgcolor', e.target.value)"
              />
              <button
                type="button"
                class="flex-1 rounded border border-slate-300 px-1 text-[10px] hover:bg-slate-50"
                @click="setWidgetField('bgcolor', 'transparent')"
              >
                Transparan
              </button>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-3 pt-1 text-xs">
          <label class="flex items-center gap-1.5">
            <input
              type="checkbox"
              :checked="!!activeWidget.fontWeight"
              @change="(e) => setWidgetField('fontWeight', e.target.checked)"
            />
            <span>Bold</span>
          </label>
          <label class="flex items-center gap-1.5">
            <input
              type="checkbox"
              :checked="!!activeWidget.uppercase"
              @change="(e) => setWidgetField('uppercase', e.target.checked)"
            />
            <span>Uppercase</span>
          </label>
          <label class="flex items-center gap-1.5">
            <input
              type="checkbox"
              :checked="!!activeWidget.border"
              @change="(e) => setWidgetField('border', e.target.checked)"
            />
            <span>Border</span>
          </label>
        </div>
      </template>

      <!-- BARCODE PROPERTIES -->
      <template v-else-if="activeWidget.type === 'label-barcode'">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Format Barcode</label>
            <select
              :value="activeWidget.barcodeFormat || 'CODE128'"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('barcodeFormat', e.target.value)"
            >
              <option value="CODE128">Code 128</option>
              <option value="CODE39">Code 39</option>
              <option value="EAN13">EAN-13</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Font Teks (pt)</label>
            <input
              type="number"
              min="5"
              max="20"
              :value="activeWidget.barcodeFontSize || 8"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @input="(e) => setWidgetField('barcodeFontSize', Number(e.target.value) || 8)"
            />
          </div>
        </div>
        <label class="flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            :checked="activeWidget.showText !== false"
            @change="(e) => setWidgetField('showText', e.target.checked)"
          />
          <span>Tampilkan Teks di Bawah Barcode</span>
        </label>
      </template>

      <!-- QR CODE PROPERTIES -->
      <template v-else-if="activeWidget.type === 'label-qrcode'">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Error Correction</label>
          <select
            :value="activeWidget.errorCorrectionLevel || 'M'"
            class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
            @change="(e) => setWidgetField('errorCorrectionLevel', e.target.value)"
          >
            <option value="L">L (7% — QR paling renggang)</option>
            <option value="M">M (15% — Standar)</option>
            <option value="Q">Q (25%)</option>
            <option value="H">H (30% — Tahan goresan)</option>
          </select>
        </div>
      </template>

      <!-- BORDER / GARIS PROPERTIES -->
      <template v-else-if="activeWidget.type === 'label-border'">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Arah Garis</label>
            <select
              :value="activeWidget.borderType"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('borderType', e.target.value)"
            >
              <option value="bottom">Horizontal</option>
              <option value="left">Vertikal</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Gaya Garis</label>
            <select
              :value="activeWidget.borderStyle"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('borderStyle', e.target.value)"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Ketebalan</label>
            <select
              :value="activeWidget.borderWidth"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @change="(e) => setWidgetField('borderWidth', e.target.value)"
            >
              <option value="1px">Tipis (1px)</option>
              <option value="2px">Sedang (2px)</option>
              <option value="3px">Tebal (3px)</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Warna</label>
            <input
              type="color"
              :value="activeWidget.borderColor || '#000000'"
              class="h-7 w-full cursor-pointer rounded border border-slate-300 p-0.5"
              @input="(e) => setWidgetField('borderColor', e.target.value)"
            />
          </div>
        </div>
      </template>

      <!-- CONTAINER PROPERTIES -->
      <template v-else-if="activeWidget.type === 'label-container'">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Latar</label>
            <input
              type="color"
              :value="activeWidget.bgcolor || '#ffffff'"
              class="h-7 w-full cursor-pointer rounded border border-slate-300 p-0.5"
              @input="(e) => setWidgetField('bgcolor', e.target.value)"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Warna Border</label>
            <input
              type="color"
              :value="activeWidget.borderColor || '#000000'"
              class="h-7 w-full cursor-pointer rounded border border-slate-300 p-0.5"
              @input="(e) => setWidgetField('borderColor', e.target.value)"
            />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Tebal Border (mm)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              :value="activeWidget.borderWidth"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @input="(e) => setWidgetField('borderWidth', Number(e.target.value) || 0)"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Radius Sudut (mm)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              :value="activeWidget.radius"
              class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              @input="(e) => setWidgetField('radius', Number(e.target.value) || 0)"
            />
          </div>
        </div>
      </template>

      <!-- IMAGE & LOGO PROPERTIES -->
      <template v-else-if="activeWidget.type === 'label-image' || activeWidget.type === 'label-pic'">
        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Unggah Gambar / Logo</label>
          <label class="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-sky-400 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-100">
            <Upload class="h-4 w-4" />
            <span>Pilih File Gambar (PNG/SVG/JPG)</span>
            <input type="file" accept="image/*" class="hidden" @change="handleFileUpload" />
          </label>
        </div>

        <div>
          <label class="mb-1 block text-[11px] font-semibold text-slate-600">Atau URL / Data URL</label>
          <input
            type="text"
            :value="activeWidget.src"
            placeholder="https://... atau data:image/..."
            class="w-full rounded border border-slate-300 px-2 py-1 text-xs"
            @input="(e) => setWidgetField('src', e.target.value)"
          />
        </div>

        <label class="flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            :checked="!!activeWidget.blackWhite"
            @change="(e) => setWidgetField('blackWhite', e.target.checked)"
          />
          <span>Filter Hitam-Putih Kontras Tinggi (Thermal)</span>
        </label>
      </template>
    </div>
  </aside>
</template>
