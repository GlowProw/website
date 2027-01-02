<script setup lang="ts">
import {Enemy, Enemies} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";

import Banner from "@/components/Banner.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import EnemiesDescriptions from "@/components/snbWidget/enemiesDescriptions.vue";
import LootEntriesWidget from "@/components/snbWidget/lootEntriesWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id?: string,
  data?: Enemy,
  isShowOpenDetail?: boolean,
  isWidget?: boolean,
}>(), {
  id: '',
  data: null,
  isShowOpenDetail: true,
  isWidget: false,
})

const {t} = useI18nUtils(),
    router = useRouter(),
    cdnStore = useCDNAssetsServiceStore(),
    {enemy} = useI18nReadName(),
    enemies: any = Enemies

const enemiesCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['baseInfo', 'summonItem', 'loot'] : 'baseInfo'
})
const i: Ref<Enemy | null> = ref(null)

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const enemyId = computed(() => i.value?.id || '')

/**
 * 有航线时航线的状态描述由 EnemiesDescriptions 统一列出，因此只看根描述兜底
 */
const hasDescription = computed(() => {
  if (!i.value) return false
  if (((i.value as any).routes || []).length) return true
  return !!enemy(i.value.id).description()
})

const enemyDifficultyDescription = computed(() => {
  if (!enemyId.value) return ''
  return enemy(enemyId.value).difficultyDescription()
})

/**
 * 世界等级：key 为世界编号，value 为该世界下的敌人等级
 */
const getWorldTierEntries = (tiers: Record<string, number> | undefined) =>
    Object.entries(tiers || {}).sort((a, b) => Number(a[0]) - Number(b[0]));

const worldTierEntries = computed(() => {
  const rootEntries = getWorldTierEntries(i.value?.worldTiers).reverse();
  if (rootEntries.length) {
    return rootEntries.map(entry => ({
      key: `root-${entry[0]}`,
      routeLabel: '',
      world: entry[0],
      level: entry[1]
    }));
  }
  return ((i.value as any)?.routes || []).flatMap((routeItem: any, index: number) => {
    const routeLabel = t('codex.enemy.route', {num: index + 1});
    return getWorldTierEntries(routeItem.worldTiers)
        .reverse()
        .map(entry => ({
          key: `${routeItem.id || index}-${entry[0]}`,
          routeLabel,
          world: entry[0],
          level: entry[1]
        }));
  });
});

const lootSections = computed(() => {
  const result: { key: string; routeLabel: string; entries: any }[] = [];
  if (!i.value) return result;
  if ((i.value as any).loot) {
    result.push({ key: 'root', routeLabel: '', entries: (i.value as any).loot });
  }
  for (const [index, r] of ((i.value as any).routes || []).entries()) {
    if (r.loot) {
      result.push({
        key: `route-${r.id || index}`,
        routeLabel: t('codex.enemy.route', {num: index + 1}),
        entries: r.loot
      });
    }
  }
  return result;
});

const onReady = () => {
  i.value = enemies[props?.data?.key || props?.data?.id || props?.id || ''] || null
  if (!i.value) return

  const iconId = i.value.icon || i.value.type
  enemiesCardData.value.icon = cdnStore.currentService.image.url({
    'glow-prow': {
      id: iconId,
      category: 'enemies'
    },
    'glow-prow-zh-cn': {
      id: iconId,
      category: 'enemies'
    },
    'local-test': {
      id: iconId,
      category: 'enemies'
    },
  })

  if (props.isWidget) {
    enemiesCardData.value.panel = ['baseInfo', 'summonItem', 'loot'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'enemies', id: props.id || props?.data?.id || '' });
    }, 200);
  } else {
    enemiesCardData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

watch(() => props.data, () => {
  onReady()
}, {deep: true})

watch(() => cdnStore.selectedService, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'EnemiesCardDetail'
})
</script>

<template>
  <v-card :border="!isWidget" class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat v-if="i && i.id">
    <Banner class="demo-reel-header pa-10">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="enemies-card-name card-name font-weight-bold w-66">
        <span :title="enemy(i.id).name()">{{ enemy(i.id).name() }}</span>
      </h1>
      <p class="card-id mb-1 mt-2">{{ i.id }}</p>

      <div class="card-chip d-flex flex-wrap ga-2 mt-3">
        <v-chip inline class="badge-flavor text-center text-black" v-if="i.category">
          {{ t(`codex.enemy.categorys.${i.category}`) }}
        </v-chip>
        <v-chip inline class="badge-flavor text-center text-black" v-if="i.type">
          {{ t(`map.types.${i.type}.name`) }}
        </v-chip>
      </div>

      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="enemiesCardData.icon" class="enemies-mirror-image"></v-img>
      </div>
    </Banner>

    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <div class="px-6" v-if="hasDescription">
        <EnemiesDescriptions :id="i.id"></EnemiesDescriptions>
      </div>

      <v-expansion-panels flat class="mt-5" v-model="enemiesCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="i.difficulty || i.participants || worldTierEntries.length">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense>
              <v-col cols="12" v-if="i.difficulty">
                <v-text-field readonly hide-details variant="underlined" density="compact">
                  <template v-slot:default>
                    {{ i.difficulty.minimumPeople || 1 }}+ {{ String(i.difficulty.type).toUpperCase() }}
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('map.difficulty') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="i.participants">
                <v-text-field :value="i.participants" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.enemy.participants') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-for="entry in worldTierEntries" :key="entry.key">
                <v-text-field readonly hide-details variant="underlined" density="compact">
                  <template v-slot:default>
                    {{ t('map.worldTierValue', {num: entry.world}) }}
                    <span class="ml-2 font-weight-bold">{{ entry.level }}</span>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">
                      {{ entry.routeLabel ? `${entry.routeLabel} · ` : '' }}{{ t('codex.enemy.worldTiers') }}
                    </p>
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
            value="summonItem"
            v-if="i.summonItem">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.enemy.summonItem') }}
            </div>
          </template>
          <template v-slot:text>
            <LootEntriesWidget :entries="i.summonItem" is-always-show-quantity :is-widget="isWidget"></LootEntriesWidget>
          </template>
        </v-expansion-panel>

        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="loot"
            v-if="lootSections.length">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('map.possibleLoot') }}
            </div>
          </template>
          <template v-slot:text>
            <div v-for="section in lootSections" :key="section.key" class="mb-4">
              <div v-if="section.routeLabel" class="text-caption font-weight-bold opacity-70 mb-2">
                {{ section.routeLabel }}
              </div>
              <LootEntriesWidget :entries="section.entries" :is-widget="isWidget"></LootEntriesWidget>
            </div>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>

    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center ga-2" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/enemy/${i.key}`)" class="mr-4">
        {{ t('codex.enemy.lookDetail') }}
      </BtnWidget>
      <BtnWidget
          v-if="cardTooltipContext"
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

.enemies-mirror-image {
  position: absolute;
  right: 0;
  transform: scaleX(-1);
  width: 80px;
}

.enemies-card-name {
  line-height: 1.2 !important;
}
</style>
