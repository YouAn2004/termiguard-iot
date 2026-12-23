<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { usePlantationStore } from '@/stores/plantationStore'
import { useI18n } from '@/i18n'
import PlantationMap from '@/components/PlantationMap.vue'
import StationCard from '@/components/StationCard.vue'
import TelemetryChart from '@/components/TelemetryChart.vue'
import MfccVisualizer from '@/components/MfccVisualizer.vue'
import StationModal from '@/components/StationModal.vue'
import FieldVerificationModal from '@/components/FieldVerificationModal.vue'
import { api } from '@/api'
import type { Station, AlertEvent, TelemetryRecord } from '@/types'
import {
  ShieldAlert,
  Droplets,
  Clock,
  Radio,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Moon,
  ClipboardCheck,
  History,
  ChevronDown,
  MapPin
} from '@lucide/vue'

const store = usePlantationStore()
const router = useRouter()
const route = useRoute()
const { t, translateLevel } = useI18n()

const isStationModalOpen = ref(false)
const stationToEdit = ref<Station | null>(null)
const isVerifyModalOpen = ref(false)
const stationForVerify = ref<string>('')
const stationHistory = ref<TelemetryRecord[]>([])

// Helper to normalize station plantation zone (maps unconfigured/empty zones to Unassigned)
function getStationZone(station: Station): string {
  if (!station.plantationZone || station.plantationZone.trim() === '' || station.isProfileComplete === false || station.plantationZone === 'Unassigned (Pending Setup)') {
    return 'Unassigned (Pending Setup)'
  }
  return station.plantationZone
}

function formatZoneLabel(zone: string): string {
  if (zone === 'Unassigned (Pending Setup)') return t('common.unassignedZone')
  return zone
}

// Plantation Zone Filter State (Displays one zone at once to prevent clutter)
const selectedZone = ref<string>('')

// Unique list of available plantation zones from stations
const availableZones = computed(() => {
  const zones = new Set<string>()
  store.stations.forEach(s => {
    zones.add(getStationZone(s))
  })
  return Array.from(zones).sort((a, b) => {
    if (a.startsWith('Unassigned')) return 1
    if (b.startsWith('Unassigned')) return -1
    return a.localeCompare(b)
  })
})

function getZoneStationCount(zone: string): number {
  return store.stations.filter(s => getStationZone(s) === zone).length
}

watch(
  () => [store.stations, store.selectedStation],
  () => {
    if (!selectedZone.value) {
      if (store.selectedStation) {
        selectedZone.value = getStationZone(store.selectedStation)
      } else if (availableZones.value.length > 0) {
        selectedZone.value = availableZones.value[0]
      }
    }
  },
  { immediate: true, deep: true }
)

function handleZoneChange(newZone: string) {
  selectedZone.value = newZone
  if (newZone !== 'all') {
    const stationsInZone = store.stations.filter(s => getStationZone(s) === newZone)
    if (stationsInZone.length > 0 && !stationsInZone.some(s => s.id === store.selectedStationId)) {
      handleSelectStation(stationsInZone[0])
    }
  }
}

const filteredStations = computed(() => {
  if (!selectedZone.value || selectedZone.value === 'all') {
    return store.stations
  }
  return store.stations.filter(s => getStationZone(s) === selectedZone.value)
})

function handleOpenAddStation() {
  stationToEdit.value = null
  isStationModalOpen.value = true
}

function handleConfigureStation(station: Station) {
  stationToEdit.value = station
  isStationModalOpen.value = true
}

function handleOpenVerify(station?: Station) {
  stationForVerify.value = station ? station.id : store.selectedStationId
  isVerifyModalOpen.value = true
}

function handleOpenVerifyForAlert(alert: AlertEvent) {
  stationForVerify.value = alert.stationId
  isVerifyModalOpen.value = true
}

async function loadSelectedStationHistory(stationId?: string) {
  const targetId = stationId || store.selectedStationId
  if (targetId) {
    stationHistory.value = await api.stations.getHistory(targetId)
  }
}

async function handleSelectStation(station: Station) {
  store.selectStation(station.id)
  const stZone = getStationZone(station)
  if (selectedZone.value !== 'all' && stZone && stZone !== selectedZone.value) {
    selectedZone.value = stZone
  }
  await loadSelectedStationHistory(station.id)
}

async function handleSaveStation(data: any) {
  if (stationToEdit.value) {
    await store.updateStationInfo(stationToEdit.value.id, data)
  } else {
    await store.addNewStation(data)
  }
  isStationModalOpen.value = false
  stationToEdit.value = null
}

async function handleSimulateNewDiscovery() {
  const nextNum = store.stations.length
  const nextId = `ST-0${nextNum}`
  await store.simulateNewStationDiscovery(nextId)
}

watch(() => store.selectedStationId, (newId) => {
  loadSelectedStationHistory(newId)
})

onMounted(async () => {
  if (route.query.station) {
    const stId = String(route.query.station)
    store.selectStation(stId)
    const st = store.stations.find(s => s.id === stId)
    if (st) {
      selectedZone.value = getStationZone(st)
    }
    await loadSelectedStationHistory(stId)
    nextTick(() => {
      const el = document.getElementById('selected-station-deepdive')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        el.classList.add('ring-4', 'ring-cyan-500/60', 'transition-all', 'duration-500')
        setTimeout(() => {
          el.classList.remove('ring-4', 'ring-cyan-500/60')
        }, 2000)
      }
    })
  } else {
    await loadSelectedStationHistory()
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- Top KPI Metrics Ribbon -->
    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <!-- 1. Plantation Threat Status -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiThreat') }}</span>
          <ShieldAlert :size="15" :class="store.overallThreatLevel === 'Safe' ? 'text-emerald-400' : store.overallThreatLevel === 'Low' ? 'text-blue-400' : store.overallThreatLevel === 'Medium' ? 'text-amber-400' : 'text-rose-400'" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-white">{{ translateLevel(store.overallThreatLevel) }}</span>
          <span class="text-[10px] font-mono text-slate-400">ITI: {{ store.averageThreatIndex }}/100</span>
        </div>
        <div class="text-[11px] mt-1 font-medium" :class="store.overallThreatLevel === 'Safe' ? 'text-emerald-400' : store.overallThreatLevel === 'Low' ? 'text-blue-400' : store.overallThreatLevel === 'Medium' ? 'text-amber-400' : 'text-rose-400'">
          {{ store.overallThreatLevel === 'Safe' ? $t('dashboard.kpiThreatClean') : store.overallThreatLevel === 'High' ? $t('dashboard.kpiThreatHigh') : $t('dashboard.kpiThreatWatch') }}
        </div>
      </div>

      <!-- 2. Gated Duty Cycle -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiGatedState') }}</span>
          <Moon :size="15" class="text-indigo-400" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-white">{{ $t('dashboard.kpiAsleep', { count: store.dormantStationsCount }) }}</span>
          <span class="text-[10px] text-amber-400 font-semibold">{{ $t('dashboard.kpiActive', { count: store.triggeredStationsCount }) }}</span>
        </div>
        <div class="text-[11px] text-slate-400 mt-1">{{ $t('dashboard.kpiGatedDesc') }}</div>
      </div>

      <!-- 3. Reporting Cadence -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiCadence') }}</span>
          <Clock :size="15" class="text-cyan-400" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-white font-mono">15m / 24h</span>
        </div>
        <div class="text-[11px] text-cyan-400 mt-1">{{ $t('dashboard.kpiCadenceDesc') }}</div>
      </div>

      <!-- 4. Average Moisture -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiMoisture') }}</span>
          <Droplets :size="15" class="text-blue-400" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-white font-mono">{{ store.averageMoisture }}%</span>
          <span class="text-[10px] text-slate-400">{{ $t('dashboard.kpiAvg') }}</span>
        </div>
        <div class="text-[11px] text-slate-400 mt-1">{{ $t('dashboard.kpiTriggerLimit') }}</div>
      </div>

      <!-- 5. Detection Lead Time Advantage -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiLeadTime') }}</span>
          <TrendingUp :size="15" class="text-emerald-400" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-emerald-400 font-mono">+{{ store.metrics?.detectionLeadTimeDays || 42 }}d</span>
          <span class="text-[10px] text-slate-400">{{ $t('dashboard.kpiAhead') }}</span>
        </div>
        <div class="text-[11px] text-slate-400 mt-1">{{ $t('dashboard.kpiVsManual') }}</div>
      </div>

      <!-- 6. Ultra-Low-Power Sleep Ratio -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 shadow-lg flex flex-col justify-between">
        <div class="flex items-center justify-between text-slate-400 text-xs mb-1">
          <span>{{ $t('dashboard.kpiSleepRatio') }}</span>
          <CheckCircle2 :size="15" class="text-emerald-400" />
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-black text-white font-mono">99.7%</span>
          <span class="text-[10px] text-emerald-400 font-semibold">{{ $t('common.deepSleep') }}</span>
        </div>
        <div class="text-[11px] text-slate-400 mt-1">{{ $t('dashboard.kpiZeroTraffic') }}</div>
      </div>
    </div>

    <!-- Active SOP Warning Alert -->
    <div
      v-if="store.activeAlerts.length > 0"
      class="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4"
    >
      <div class="flex items-start gap-3 max-w-3xl">
        <div class="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
          <AlertTriangle :size="20" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h4 class="font-bold text-white text-sm">{{ $t('dashboard.alertBannerTitle') }}</h4>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {{ $t('dashboard.confidenceTier', { tier: translateLevel(store.activeAlerts[0].confidenceTier) }) }}
            </span>
          </div>
          <p class="text-xs text-slate-300 mt-1 leading-relaxed">
            {{ store.activeAlerts[0].summary }}
          </p>
        </div>
      </div>

      <button
        @click="handleOpenVerifyForAlert(store.activeAlerts[0])"
        class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-amber-950/40"
      >
        <span>{{ $t('dashboard.executeSop', { stage: store.activeAlerts[0].sopStage.toUpperCase() }) }}</span>
        <ArrowRight :size="14" />
      </button>
    </div>

    <!-- New IoT Station Auto-Discovery Notification Banner -->
    <div
      v-if="store.unconfiguredStations.length > 0"
      class="space-y-3"
    >
      <div
        v-for="unconfiguredSt in store.unconfiguredStations"
        :key="unconfiguredSt.id"
        class="bg-indigo-950/30 border border-indigo-500/40 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4 transition-all"
      >
        <div class="flex items-start md:items-center gap-3.5">
          <div class="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/40 shadow-inner mt-0.5 md:mt-0">
            <Radio :size="20" class="animate-pulse" />
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h4 class="font-bold text-white text-sm">
                {{ $t('dashboard.newStationDetected', { code: unconfiguredSt.code }) }}
              </h4>
              <span class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold border border-indigo-500/40 uppercase tracking-wider">
                {{ $t('dashboard.initialPacketReceived') }}
              </span>
              <span
                class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border font-mono"
                :class="unconfiguredSt.threatLevel === 'High' ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : unconfiguredSt.threatLevel === 'Medium' ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'"
              >
                {{ $t('dashboard.liveIti', { score: unconfiguredSt.threatIndex ?? 0, level: translateLevel(unconfiguredSt.threatLevel) || $t('common.monitoring') }) }}
              </span>
              <span class="text-xs font-mono text-cyan-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                {{ $t('common.moisture') }}: {{ unconfiguredSt.soilMoisture }}%
              </span>
              <span class="text-xs font-mono text-emerald-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                {{ $t('common.battery') }}: {{ unconfiguredSt.batteryLevel }}%
              </span>
            </div>
            <p class="text-xs text-slate-300 mt-1 leading-relaxed">
              {{ $t('dashboard.newStationDesc', { code: unconfiguredSt.code }) }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="router.push({ path: '/events', query: { station: unconfiguredSt.id } })"
            class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs flex items-center gap-1.5 transition border border-slate-700 shadow"
            :title="$t('dashboard.eventLogTitle')"
          >
            <History :size="14" class="text-slate-400" />
            <span>{{ $t('dashboard.eventLog') }}</span>
          </button>

          <button
            @click="handleConfigureStation(unconfiguredSt)"
            class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-indigo-950/50"
          >
            <Radio :size="14" />
            <span>{{ $t('dashboard.keyInStationProfile') }}</span>
            <ArrowRight :size="14" />
          </button>
        </div>
      </div>
    </div>

    <!-- Main Grid: Map & Live Station Quick Overview -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Left (7 Cols): Satellite Map & Station Cards -->
      <div class="lg:col-span-7 flex flex-col gap-4">
        <PlantationMap
          height-class="h-[480px]"
          @select-station="handleSelectStation"
          @configure-station="handleConfigureStation"
          @open-add-modal="handleOpenAddStation"
        />

        <!-- Station Selector Cards Header & Zone Dropdown Menu -->
        <div class="bg-slate-900/90 rounded-2xl border border-slate-800 p-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-2">
              <MapPin :size="15" class="text-emerald-400" />
              <span class="text-xs font-bold text-white uppercase tracking-wider">{{ $t('dashboard.zoneLabel') }}</span>
            </div>

            <!-- Plantation Zone Dropdown Selector -->
            <div class="relative">
              <select
                :value="selectedZone"
                @change="handleZoneChange(($event.target as HTMLSelectElement).value)"
                class="bg-slate-950 border border-slate-700 hover:border-slate-600 focus:border-emerald-500 rounded-xl pl-3 pr-8 py-1.5 text-xs font-semibold text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer appearance-none shadow-inner"
              >
                <option value="all">{{ $t('common.allPlantationZones', { count: store.stations.length }) }}</option>
                <option v-for="zone in availableZones" :key="zone" :value="zone">
                  {{ formatZoneLabel(zone) }} ({{ getZoneStationCount(zone) }})
                </option>
              </select>
              <ChevronDown :size="13" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>

            <div class="flex items-center gap-2">
              <span class="text-[11px] text-slate-400 font-mono">
                {{ filteredStations.length === 1 ? $t('dashboard.showingStations', { count: filteredStations.length }) : $t('dashboard.showingStationsPlural', { count: filteredStations.length }) }}
              </span>
              <span v-if="store.unconfiguredStations.length > 0" class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold border border-indigo-500/40">
                {{ $t('dashboard.newCountBadge', { count: store.unconfiguredStations.length }) }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              @click="handleSimulateNewDiscovery"
              class="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center gap-1.5 transition shadow"
              :title="$t('dashboard.simulateGoLiveTitle')"
            >
              <Radio :size="13" class="animate-pulse" />
              <span>{{ $t('dashboard.simulateGoLive') }}</span>
            </button>
            <button
              @click="handleOpenVerify()"
              class="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition shadow"
            >
              <ClipboardCheck :size="13" />
              <span>{{ $t('dashboard.logFieldAudit') }}</span>
            </button>
          </div>
        </div>

        <!-- Station Cards Grid -->
        <div v-if="filteredStations.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <StationCard
            v-for="st in filteredStations"
            :key="st.id"
            :station="st"
            :is-selected="store.selectedStationId === st.id"
            @select="handleSelectStation"
            @edit="handleConfigureStation"
            @open-verify="handleOpenVerify"
          />
        </div>
        <div v-else class="p-8 text-center bg-slate-900/60 rounded-2xl border border-slate-800 text-slate-400 text-xs">
          {{ $t('dashboard.noStationsInZone', { zone: formatZoneLabel(selectedZone) }) }}
        </div>
      </div>

      <!-- Right (5 Cols): Selected Station Deep-Dive -->
      <div id="selected-station-deepdive" class="lg:col-span-5 flex flex-col gap-4 rounded-2xl transition-all duration-300" v-if="store.selectedStation">
        <!-- Selected Station Header Panel -->
        <div class="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 shadow-xl">
          <div class="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-base font-black text-white">{{ store.selectedStation.code }}</span>
                <span class="text-xs font-medium text-slate-400">({{ store.selectedStation.name }})</span>
                <span v-if="store.selectedStation.isProfileComplete === false" class="px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 text-[9px] font-bold border border-indigo-700/60 uppercase">
                  {{ $t('common.newGoLive') }}
                </span>
              </div>
              <p class="text-xs font-mono">
                <template v-if="store.selectedStation.isProfileComplete === false">
                  <span class="text-indigo-400 font-semibold">{{ $t('common.profileIncomplete') }} &bull; {{ store.selectedStation.zone }}</span>
                  <button @click="handleConfigureStation(store.selectedStation)" class="ml-2 text-indigo-300 hover:text-white underline text-[11px] font-sans">
                    {{ $t('common.keyInInfo') }} &rarr;
                  </button>
                </template>
                <template v-else>
                  <span class="text-emerald-400">{{ $t('common.treePrefix') }} {{ store.selectedStation.treeTag }} &bull; {{ store.selectedStation.zone }}</span>
                </template>
              </p>
            </div>

            <div class="text-right">
              <span
                class="text-xs px-2.5 py-0.5 rounded-full font-bold border"
                :class="store.selectedStation.isAcousticGated ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'"
              >
                {{ store.selectedStation.isAcousticGated ? $t('dashboard.acousticAsleepBadge') : $t('dashboard.acousticSamplingBadge') }}
              </span>
              <p class="text-[10px] text-slate-400 mt-1">{{ store.selectedStation.lastSeen }}</p>
            </div>
          </div>

          <!-- Gauges -->
          <div class="grid grid-cols-3 gap-2 text-center">
            <!-- Soil Moisture -->
            <div class="bg-slate-950 p-2.5 rounded-xl border" :class="store.selectedStation.soilMoisture >= store.selectedStation.moistureThreshold ? 'border-amber-500/40' : 'border-slate-800'">
              <span class="text-[10px] text-slate-400 block mb-0.5">{{ $t('common.soilMoisture') }}</span>
              <span class="text-lg font-bold font-mono text-cyan-300">{{ store.selectedStation.soilMoisture }}%</span>
              <span class="text-[9px] block" :class="store.selectedStation.soilMoisture >= store.selectedStation.moistureThreshold ? 'text-amber-400 font-semibold' : 'text-slate-500'">
                {{ store.selectedStation.soilMoisture >= store.selectedStation.moistureThreshold ? $t('dashboard.triggeredGte65') : $t('dashboard.lt65Gated') }}
              </span>
            </div>

            <!-- Acoustic State -->
            <div class="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
              <span class="text-[10px] text-slate-400 block mb-0.5">{{ $t('dashboard.acousticScore') }}</span>
              <span v-if="!store.selectedStation.isAcousticGated" class="text-lg font-bold font-mono text-amber-400">
                {{ store.selectedStation.activityScore }}/100
              </span>
              <span v-else class="text-xs font-bold font-mono text-indigo-300 block mt-1.5">
                {{ $t('common.deepSleepUpper') }}
              </span>
              <span class="text-[9px] text-slate-500 block">
                {{ store.selectedStation.isAcousticGated ? $t('common.standby') : $t('common.window15m') }}
              </span>
            </div>

            <!-- Cadence / Schedule -->
            <div class="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
              <span class="text-[10px] text-slate-400 block mb-0.5">{{ $t('dashboard.nextPacket') }}</span>
              <span class="text-xs font-bold font-mono text-slate-200 mt-1 block">
                {{ store.selectedStation.isAcousticGated ? $t('common.daily24h') : $t('common.window15m') }}
              </span>
              <span class="text-[9px] text-slate-500 block">{{ $t('dashboard.loraUplink') }}</span>
            </div>
          </div>
        </div>

        <!-- Telemetry Time Series Chart -->
        <TelemetryChart
          :records="stationHistory"
          :station-code="store.selectedStation.code"
          :is-acoustic-gated="store.selectedStation.isAcousticGated"
        />

        <!-- MFCC Spectral & Softmax Classifier -->
        <MfccVisualizer
          :mfcc-features="store.selectedStation.mfccFeatures"
          :activity-score="store.selectedStation.activityScore"
          :confidence-tier="store.selectedStation.confidenceTier"
          :is-acoustic-gated="store.selectedStation.isAcousticGated"
          :soil-moisture="store.selectedStation.soilMoisture"
          :moisture-threshold="store.selectedStation.moistureThreshold"
        />

        <!-- Live Telemetry Feed -->
        <div class="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 shadow-xl">
          <div class="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
            <div class="flex items-center gap-2">
              <Radio :size="15" class="text-emerald-400" />
              <h4 class="text-xs font-bold text-white uppercase tracking-wider">{{ $t('dashboard.wsFeedTitle') }}</h4>
            </div>
            <span class="text-[10px] text-slate-400">{{ $t('dashboard.wsFeedSub') }}</span>
          </div>

          <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-[11px] font-mono">
            <div
              v-for="pkt in store.livePackets.slice(0, 5)"
              :key="pkt.id"
              class="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800/80 hover:border-slate-700"
            >
              <div class="flex items-center gap-2">
                <span
                  class="w-2 h-2 rounded-full"
                  :class="(pkt.eventType || pkt.transmissionType) === '15min_triggered_event' ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'"
                ></span>
                <span class="text-slate-400">{{ pkt.timestamp.split(' ')[1] }}</span>
                <span class="text-white font-bold">{{ pkt.stationId }}</span>
              </div>

              <div class="flex items-center gap-2.5">
                <span class="text-cyan-400">{{ pkt.soilMoisture }}%</span>

                <span v-if="(pkt.eventType || pkt.transmissionType) === '15min_triggered_event'" class="text-amber-400 font-bold">
                  {{ $t('common.score') }}: {{ pkt.acousticScore ?? pkt.activityScore }}
                </span>
                <span v-else class="text-slate-500 italic">
                  {{ $t('dashboard.batPrefix') }} {{ pkt.batteryLevel }}%
                </span>

                <span
                  class="text-[10px] px-1.5 py-0.2 rounded font-sans font-bold"
                  :class="(pkt.eventType || pkt.transmissionType) === '15min_triggered_event' ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'bg-slate-800 text-slate-300'"
                >
                  {{ (pkt.eventType || pkt.transmissionType) === '15min_triggered_event' ? $t('dashboard.trig15m') : $t('dashboard.dailyPingUpper') }}
                </span>
              </div>
            </div>

            <div v-if="store.livePackets.length === 0" class="text-slate-500 text-center py-4 text-xs font-sans">
              {{ $t('dashboard.waitingPackets') }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modals -->
    <StationModal
      :is-open="isStationModalOpen"
      :station-to-edit="stationToEdit"
      @close="isStationModalOpen = false; stationToEdit = null"
      @save="handleSaveStation"
    />

    <FieldVerificationModal
      :is-open="isVerifyModalOpen"
      :preselected-station-id="stationForVerify"
      @close="isVerifyModalOpen = false"
    />
  </div>
</template>
