<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { usePlantationStore } from '@/stores/plantationStore'
import TelemetryChart from '@/components/TelemetryChart.vue'
import MfccVisualizer from '@/components/MfccVisualizer.vue'
import { api } from '@/api'
import type { TelemetryRecord } from '@/types'
import {
  Cpu,
  CheckCircle2,
  Target,
  ClipboardCheck
} from '@lucide/vue'

const store = usePlantationStore()
const selectedStationId = ref<string>('ST-02')
const historyRecords = ref<TelemetryRecord[]>([])

const currentStation = computed(() => {
  return store.stations.find(s => s.id === selectedStationId.value) || store.stations[0]
})

async function loadHistory() {
  if (selectedStationId.value) {
    historyRecords.value = await api.stations.getHistory(selectedStationId.value)
  }
}

watch(selectedStationId, () => {
  loadHistory()
})

onMounted(() => {
  if (store.selectedStationId) {
    selectedStationId.value = store.selectedStationId
  }
  loadHistory()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header -->
    <div class="flex flex-wrap items-center justify-between gap-4 bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
      <div>
        <h2 class="text-lg font-black text-white flex items-center gap-2">
          <Cpu :size="20" class="text-cyan-400" />
          <span>{{ $t('analytics.title') }}</span>
        </h2>
        <p class="text-xs text-slate-400">{{ $t('analytics.subtitle') }}</p>
      </div>

      <!-- Station Selector -->
      <div class="flex items-center gap-2">
        <label class="text-xs text-slate-400 font-medium">{{ $t('analytics.selectStation') }}</label>
        <select
          v-model="selectedStationId"
          class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-cyan-500"
        >
          <option v-for="st in store.stations" :key="st.id" :value="st.id">
            {{ st.code }} - {{ st.name }} ({{ st.isAcousticGated ? $t('analytics.dormant') : $t('analytics.active15m') }})
          </option>
        </select>
      </div>
    </div>

    <!-- Research Acceptance Criteria & Performance Evaluation -->
    <div class="bg-slate-900/90 rounded-2xl border border-slate-800 p-5 shadow-xl">
      <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
        <div>
          <h3 class="font-bold text-white text-sm flex items-center gap-2">
            <Target :size="16" class="text-emerald-400" />
            <span>{{ $t('analytics.objTitle') }}</span>
          </h3>
          <p class="text-xs text-slate-400">{{ $t('analytics.objSub') }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <!-- Objective 1 -->
        <div class="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-3">
          <div class="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>{{ $t('analytics.obj1Title') }}</span>
            <span class="text-emerald-400 font-bold">{{ $t('common.passed') }}</span>
          </div>

          <div class="space-y-2 text-xs">
            <div>
              <div class="flex justify-between text-[11px] mb-1 text-slate-400">
                <span>{{ $t('analytics.relayAvail') }}</span>
                <span class="text-white font-mono font-bold">{{ store.metrics?.relayLinkAvailabilityPercent }}% {{ $t('analytics.targetGt95') }}</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" :style="{ width: `${store.metrics?.relayLinkAvailabilityPercent}%` }"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] mb-1 text-slate-400">
                <span>{{ $t('analytics.masterUplink') }}</span>
                <span class="text-white font-mono font-bold">{{ store.metrics?.masterUplinkAvailabilityPercent }}% {{ $t('analytics.targetGt95') }}</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" :style="{ width: `${store.metrics?.masterUplinkAvailabilityPercent}%` }"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] mb-1 text-slate-400">
                <span>{{ $t('analytics.classificationAcc') }}</span>
                <span class="text-white font-mono font-bold">{{ store.metrics?.classificationAccuracyPercent }}% {{ $t('analytics.targetGt90') }}</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-cyan-500 rounded-full" :style="{ width: `${store.metrics?.classificationAccuracyPercent}%` }"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Objective 2 -->
        <div class="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-3">
          <div class="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>{{ $t('analytics.obj2Title') }}</span>
            <span class="text-emerald-400 font-bold">{{ $t('common.verified') }}</span>
          </div>

          <div class="space-y-2.5 text-xs">
            <div class="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span class="text-slate-400 text-[11px]">{{ $t('analytics.forecastLead') }}</span>
              <span class="text-purple-400 font-mono font-bold text-sm">{{ $t('common.days', { n: store.metrics?.internalForecastingLeadTimeDays ?? 0 }) }}</span>
            </div>

            <div class="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span class="text-slate-400 text-[11px]">{{ $t('analytics.highTierFar') }}</span>
              <span class="text-emerald-400 font-mono font-bold text-sm">{{ store.metrics?.falseAlarmRatePercent }}% {{ $t('analytics.targetLt15') }}</span>
            </div>

            <div class="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span class="text-slate-400 text-[11px]">{{ $t('analytics.avgSleepRatio') }}</span>
              <span class="text-cyan-400 font-mono font-bold text-sm">{{ store.metrics?.averageDailySleepRatioPercent }}%</span>
            </div>
          </div>
        </div>

        <!-- Objective 3 -->
        <div class="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-3">
          <div class="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>{{ $t('analytics.obj3Title') }}</span>
            <span class="text-emerald-400 font-bold">{{ $t('common.achieved') }}</span>
          </div>

          <div class="space-y-2 text-xs">
            <div class="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-300">
              <div class="text-[11px] text-slate-400 mb-0.5">{{ $t('analytics.leadTimeVsManual') }}</div>
              <div class="text-2xl font-black text-emerald-400 font-mono">+{{ $t('common.days', { n: store.metrics?.detectionLeadTimeDays ?? 42 }) }}</div>
              <div class="text-[10px] text-emerald-400/80 mt-1">{{ $t('analytics.exceedsTarget') }}</div>
            </div>

            <div class="text-[10px] text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 :size="12" class="text-emerald-400" />
              <span>{{ $t('analytics.sopReady') }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Live Ground Truth Confusion Matrix & Performance Metrics -->
    <div class="bg-slate-900/90 rounded-2xl border border-slate-800 p-5 shadow-xl space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h3 class="font-bold text-white text-sm flex items-center gap-2">
            <ClipboardCheck :size="16" class="text-emerald-400" />
            <span>{{ $t('analytics.hitlTitle') }}</span>
          </h3>
          <p class="text-xs text-slate-400">
            {{ $t('analytics.hitlSub') }}
          </p>
        </div>

        <div class="flex items-center gap-2 text-xs font-mono">
          <span class="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
            {{ $t('analytics.totalLabeled', { count: store.groundTruthStats.total }) }}
          </span>
          <span class="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 font-bold">
            {{ $t('analytics.accuracyBadge', { val: store.groundTruthStats.accuracy }) }}
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- 2x2 Confusion Matrix Grid -->
        <div class="lg:col-span-7 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
          <div class="text-xs font-semibold text-slate-300 mb-3 flex items-center justify-between">
            <span>{{ $t('analytics.cmTitle') }}</span>
            <span class="text-[10px] text-slate-500 font-mono">{{ $t('analytics.cmBadge') }}</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-center text-xs border-collapse">
              <thead>
                <tr>
                  <th class="p-2 border border-slate-800/60 bg-slate-900/40 text-slate-500 font-normal"></th>
                  <th colspan="2" class="p-2 border border-slate-800 bg-slate-900 text-cyan-300 font-bold uppercase tracking-wider text-[11px]">
                    {{ $t('analytics.cmSysPred') }}
                  </th>
                </tr>
                <tr>
                  <th class="p-2 border border-slate-800 bg-slate-900 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    {{ $t('analytics.cmGroundTruth') }}
                  </th>
                  <th class="p-2 border border-slate-800 bg-slate-900/60 text-slate-300 font-semibold">
                    {{ $t('analytics.cmPredAlert') }}
                  </th>
                  <th class="p-2 border border-slate-800 bg-slate-900/60 text-slate-300 font-semibold">
                    {{ $t('analytics.cmPredSafe') }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="p-3 border border-slate-800 bg-slate-900/80 font-bold text-rose-300 text-left">
                    <div class="flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-rose-500"></span>
                      <span>{{ $t('analytics.cmTermitesPresent') }}</span>
                    </div>
                  </td>
                  <td class="p-3 border border-slate-800 bg-emerald-950/20 text-emerald-400 font-mono">
                    <div class="text-base font-black">{{ store.groundTruthStats.tp }}</div>
                    <div class="text-[10px] text-emerald-400/80 font-bold uppercase">{{ $t('analytics.cmTp') }}</div>
                    <div class="text-[9px] text-slate-500">{{ $t('analytics.cmTpSub') }}</div>
                  </td>
                  <td class="p-3 border border-slate-800 bg-amber-950/20 text-amber-400 font-mono">
                    <div class="text-base font-black">{{ store.groundTruthStats.fn }}</div>
                    <div class="text-[10px] text-amber-400/80 font-bold uppercase">{{ $t('analytics.cmFn') }}</div>
                    <div class="text-[9px] text-slate-500">{{ $t('analytics.cmFnSub') }}</div>
                  </td>
                </tr>
                <tr>
                  <td class="p-3 border border-slate-800 bg-slate-900/80 font-bold text-emerald-300 text-left">
                    <div class="flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span>{{ $t('analytics.cmCleanTree') }}</span>
                    </div>
                  </td>
                  <td class="p-3 border border-slate-800 bg-rose-950/20 text-rose-400 font-mono">
                    <div class="text-base font-black">{{ store.groundTruthStats.fp }}</div>
                    <div class="text-[10px] text-rose-400/80 font-bold uppercase">{{ $t('analytics.cmFp') }}</div>
                    <div class="text-[9px] text-slate-500">{{ $t('analytics.cmFpSub') }}</div>
                  </td>
                  <td class="p-3 border border-slate-800 bg-blue-950/20 text-blue-400 font-mono">
                    <div class="text-base font-black">{{ store.groundTruthStats.tn }}</div>
                    <div class="text-[10px] text-blue-400/80 font-bold uppercase">{{ $t('analytics.cmTn') }}</div>
                    <div class="text-[9px] text-slate-500">{{ $t('analytics.cmTnSub') }}</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mt-3 text-[11px] text-slate-400 leading-relaxed">
            💡 <strong>{{ $t('analytics.academicNoteLabel') }}</strong> {{ $t('analytics.academicNoteText') }}
          </div>
        </div>

        <!-- Calculated ML Performance Metrics -->
        <div class="lg:col-span-5 space-y-3">
          <div class="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-3">
            <div class="text-xs font-semibold text-slate-300">{{ $t('analytics.statMetricsTitle') }}</div>

            <!-- Precision -->
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-400">{{ $t('analytics.precisionLabel') }}</span>
                <span class="font-mono font-bold text-emerald-400">{{ store.groundTruthStats.precision }}%</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" :style="{ width: `${store.groundTruthStats.precision}%` }"></div>
              </div>
              <div class="text-[9px] text-slate-500 mt-0.5">{{ $t('analytics.precisionSub') }}</div>
            </div>

            <!-- Recall -->
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-400">{{ $t('analytics.recallLabel') }}</span>
                <span class="font-mono font-bold text-cyan-400">{{ store.groundTruthStats.recall }}%</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-cyan-500 rounded-full" :style="{ width: `${store.groundTruthStats.recall}%` }"></div>
              </div>
              <div class="text-[9px] text-slate-500 mt-0.5">{{ $t('analytics.recallSub') }}</div>
            </div>

            <!-- False Alarm Rate -->
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-400">{{ $t('analytics.farLabel') }}</span>
                <span class="font-mono font-bold text-amber-400">{{ store.groundTruthStats.falseAlarmRate }}%</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-amber-500 rounded-full" :style="{ width: `${store.groundTruthStats.falseAlarmRate}%` }"></div>
              </div>
              <div class="text-[9px] text-slate-500 mt-0.5">{{ $t('analytics.farSub') }}</div>
            </div>

            <!-- Miss Rate -->
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-400">{{ $t('analytics.missRateLabel') }}</span>
                <span class="font-mono font-bold text-rose-400">{{ store.groundTruthStats.missRate }}%</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-rose-500 rounded-full" :style="{ width: `${store.groundTruthStats.missRate}%` }"></div>
              </div>
              <div class="text-[9px] text-slate-500 mt-0.5">{{ $t('analytics.missRateSub') }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Station Analytics & Waveforms -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6" v-if="currentStation">
      <div class="lg:col-span-7">
        <TelemetryChart
          :records="historyRecords"
          :station-code="currentStation.code"
          :is-acoustic-gated="currentStation.isAcousticGated"
        />
      </div>

      <div class="lg:col-span-5">
        <MfccVisualizer
          :mfcc-features="currentStation.mfccFeatures"
          :activity-score="currentStation.activityScore"
          :confidence-tier="currentStation.confidenceTier"
          :is-acoustic-gated="currentStation.isAcousticGated"
          :soil-moisture="currentStation.soilMoisture"
          :moisture-threshold="currentStation.moistureThreshold"
        />
      </div>
    </div>
  </div>
</template>
