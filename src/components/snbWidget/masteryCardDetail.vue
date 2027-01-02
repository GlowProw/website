<script setup lang="ts">
import {Masterys} from "glow-prow-data";
import {computed, inject, onMounted, ref, type Ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";

import LightRays from "../LightRays.vue";
import Banner from "@/components/Banner.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import MasteryDescription from "@/components/snbWidget/masteryDescription.vue";
import MasteryName from "@/components/snbWidget/masteryName.vue";
import MasteryPrerequisitesWidget from "@/components/snbWidget/masteryPrerequisitesWidget.vue";
import MasterySubsequentWidget from "@/components/snbWidget/masterySubsequentWidget.vue";
import SeasonName from "@/components/snbWidget/seasonName.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
}>(), {
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const router = useRouter()
const {mastery} = useI18nReadName()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const masteryCardData = ref<any>({
  panel: props.isWidget ? ['baseInfo', 'prerequisites', 'subsequent'] : 'baseInfo'
})

// 查找节点数据
const nodeData = computed(() => {
  const rawId = props.id;
  for (const tree of Object.values(Masterys)) {
    if (tree && (tree as any).nodes) {
      if ((tree as any).nodes[rawId]) {
        return (tree as any).nodes[rawId];
      }
      for (const node of Object.values((tree as any).nodes)) {
        if ((node as any).key === rawId || (node as any).id === rawId) {
          return node;
        }
      }
    }
  }
  return null;
});

const category = computed(() => nodeData.value?.category || 'default');
const role = computed(() => nodeData.value?.role || '');
const season = computed(() => nodeData.value?.season || '');
const skillId = computed(() => nodeData.value?.id || props.id);

const hasDescription = computed(() => {
  const text = String(mastery(skillId.value).description() || '').trim()
  return Boolean(text) && text !== '-' && !text.startsWith('snb.')
});

// 类别对应的色彩
const categoryColor = computed(() => {
  switch (category.value) {
    case 'offensive':
      return '#c9414a';
    case 'defensive':
      return '#3e7295';
    case 'impetus':
      return '#9a7f2c';
    default:
      return '#3a8240';
  }
});

const onReady = () => {
  if (props.isWidget) {
    masteryCardData.value.panel = ['baseInfo', 'prerequisites', 'subsequent'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'mastery', id: props.id });
    }, 200);
  } else {
    masteryCardData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'MasteryCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="nodeData">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, ${categoryColor} 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <div class="d-flex align-start ga-4">
        <div class="flex-grow-1">
          <h1 class="mastery-card-name card-name font-weight-bold text-h5">
            <MasteryName :id="skillId"/>
          </h1>
          <p class="card-id mb-1 mt-1 font-monospace">{{ skillId }}</p>
        </div>
      </div>

      <div class="card-chip d-flex ga-2 mt-3">
        <v-chip inline
                class="badge-flavor text-center text-black"
                v-if="category">{{ t(`mastery.categorys.${category}`) || t(`codex.types.${category}`) || category }}
        </v-chip>
        <v-chip inline
                class="badge-flavor text-center text-black"
                v-if="role">{{ t(`codex.mastery.roles.${role}`) || t(`codex.types.${role}`) || role }}
        </v-chip>
        <v-chip inline
                class="badge-flavor text-center text-black"
                v-if="season">
          <SeasonName :id="season.id"></SeasonName>
        </v-chip>
      </div>

      <LightRays
          rays-origin="top-right"
          quality="low"
          :rays-color="categoryColor"
          :rays-speed="2"
          :light-spread="10"
          :ray-length="10"
          :follow-mouse="false"
          :mouse-influence="0"
          :noise-amount="0"
          :distortion="0"
          class="w-100 h-100 pointer-events-none position-absolute top-0 right-0"
      />
    </Banner>

    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <template v-if="isShowDescription && hasDescription">
        <div class="mb-5 px-6 description">
          <MasteryDescription :id="skillId"/>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="masteryCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="nodeData?.cost || category || role || season">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense class="px-2">
              <v-col cols="12" v-if="nodeData?.cost">
                <v-text-field
                    :value="nodeData.cost"
                    readonly
                    hide-details
                    variant="underlined"
                    density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">
                      {{ nodeData.role === 'seasonalPerk' ? t('mastery.card.perkCost') : t('mastery.card.pointCost') }}
                    </p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="category">
                <v-text-field
                    :value="t(`mastery.categorys.${category}`) || t(`codex.types.${category}`) || category"
                    readonly
                    hide-details
                    variant="underlined"
                    density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.item.category') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="role">
                <v-text-field
                    :value="t(`codex.mastery.roles.${role}`) || t(`codex.types.${role}`) || role"
                    readonly
                    hide-details
                    variant="underlined"
                    density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.mastery.role') }}</p>
                  </template>
                </v-text-field>
              </v-col>
            </v-row>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="prerequisites"
            v-if="nodeData?.requisite && nodeData.requisite.length > 0">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('mastery.debug.requisites') }}
            </div>
          </template>
          <template v-slot:text>
            <MasteryPrerequisitesWidget :id="skillId" :data="nodeData" :is-widget="isWidget"/>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="subsequent">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('mastery.card.dependentNodes') }}
            </div>
          </template>
          <template v-slot:text>
            <MasterySubsequentWidget :id="skillId" :data="nodeData" :is-widget="isWidget"/>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>

    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/mastery/${skillId}`)">
        {{ t('codex.mastery.lookDetail') }}
      </BtnWidget>
      <BtnWidget
          v-if="cardTooltipContext"
          class="ml-4"
          hotkey-action="pinCardTooltip"
          :color="cardTooltipContext.isPinned.value ? 'var(--main-color)' : undefined"
          :icon="cardTooltipContext.isPinned.value ? 'mdi-pin-off-outline' : 'mdi-pin-outline'"
          @action-complete="cardTooltipContext.togglePin">
        {{ cardTooltipContext.isPinned.value ? t('codex.item.unpinCard') : t('codex.item.pinCard') }}
      </BtnWidget>
    </v-card-actions>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/demo-reel";

.mastery-card-name {
  line-height: 1.2 !important;
  font-size: 1rem;
}
</style>
