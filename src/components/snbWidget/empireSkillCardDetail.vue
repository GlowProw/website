<script setup lang="ts">
import {EmpireSkills} from "glow-prow-data";
import {computed, inject, onMounted, ref, type Ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useI18nUtils} from "@/assets/sripts/i18n_util";

import Banner from "@/components/Banner.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import EmpireSkillDescription from "@/components/snbWidget/empireSkillDescription.vue";
import EmpireSkillIconWidget from "@/components/snbWidget/empireSkillIconWidget.vue";
import EmpireSkillName from "@/components/snbWidget/empireSkillName.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowDescription?: boolean,
  isShowOpenDetail?: boolean,
  isWidget?: boolean,
}>(), {
  isShowDescription: true,
  isShowOpenDetail: true,
  isWidget: false,
});

const {t, te} = useI18nUtils();
const router = useRouter();

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const empireSkillCardData = ref<any>({
  panel: props.isWidget ? ['baseInfo', 'requirements', 'costs'] : 'baseInfo'
});

const skill = computed(() => EmpireSkills[props.id]
    || Object.values(EmpireSkills).find(item => item.id === props.id)
    || null);

/**
 * 技能基础 id，同一技能在不同阵营存在多个唯一键，文案需按基础 id 读取
 */
const baseId = computed(() => skill.value?.id || props.id);

const hasDescription = computed(() => {
  if (!skill.value) return false;
  const id = baseId.value;
  const stage = (skill.value as any).stage;
  if (te(`snb.empireSkills.${id}.effects.general`)) return true;
  if (stage && stage > 1) {
    for (let n = 1; n <= stage; n++) {
      if (te(`snb.empireSkills.${id}.effects.${n}`)) return true;
    }
    return false;
  }
  return te(`snb.empireSkills.${id}.effects.1`);
});

/**
 * 前置技能条件
 */
const realRequisites = computed(() => {
  const req = (skill.value as any)?.requisite;
  if (!req) return [];
  return Array.isArray(req) ? req : [req];
});

const onReady = () => {
  if (props.isWidget) {
    empireSkillCardData.value.panel = ['baseInfo', 'requirements', 'costs'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'empireSkill', id: props.id });
    }, 200);
  } else {
    empireSkillCardData.value.panel = 'baseInfo';
  }
};

watch(() => props.id, () => {
  onReady();
});

onMounted(() => {
  onReady();
});

defineOptions({
  name: "EmpireSkillCardDetail"
});
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="skill">
    <Banner class="demo-reel-header pa-6">
      <div class="d-flex align-center mb-2" v-if="skill.type">
        <FactionIconWidget :name="skill.type" size="24px" class="mr-2"></FactionIconWidget>
      </div>

      <h1 class="skill-card-name font-weight-bold w-66">
        <EmpireSkillName :id="baseId"></EmpireSkillName>
      </h1>
      <p class="mb-1 mt-1">{{ skill.id }}</p>

      <div class="d-flex ga-2 align-center mt-3 flex-wrap">
        <v-chip inline
          class="badge-flavor text-center text-black" v-if="skill.stage">
            {{ t('empireSkillSimulation.stage', {num: skill.stage}) }}
        </v-chip>
      </div>
    </Banner>

    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <template v-if="isShowDescription && hasDescription">
        <div class="mb-5 px-6 description">
          <EmpireSkillDescription :id="baseId" />
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="empireSkillCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="skill.stage || skill.type">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense>
              <v-col cols="12" v-if="skill.stage">
                <v-text-field
                    :value="t('empireSkillSimulation.stage', {num: skill.stage})"
                    readonly
                    hide-details
                    variant="underlined"
                    density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('empireSkillSimulation.stageTitle') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="skill.type">
                <v-text-field
                    :value="t(`snb.factions.${skill.type}.name`)"
                    readonly
                    hide-details
                    variant="underlined"
                    density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.item.faction') }}</p>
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
            value="requirements"
            v-if="realRequisites.length > 0">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('empireSkillSimulation.requirements') }}
            </div>
          </template>
          <template v-slot:text>
            <v-list density="compact" class="bg-transparent pa-0">
              <v-list-item v-for="req in realRequisites" :key="req" class="px-0">
                <v-row no-gutters align="center">
                  <v-col cols="auto" class="mr-2">
                    <ItemSlotBase size="50px" :padding="0">
                      <EmpireSkillIconWidget :id="req" :isShowTooltip="true" :isOpenDetail="false" size="50px" />
                    </ItemSlotBase>
                  </v-col>
                  <v-col>
                    <span class="text-amber">
                      <EmpireSkillName :id="req" />
                    </span>
                  </v-col>
                </v-row>
              </v-list-item>
            </v-list>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="costs"
            v-if="skill.requiredCost && Object.keys(skill.requiredCost).length > 0">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('empireSkillSimulation.requiredCost') }}
            </div>
          </template>
          <template v-slot:text>
            <v-table density="compact" class="bg-transparent border">
              <thead>
                <tr>
                  <th>{{ t('empireSkillSimulation.stage', {num: '#'}) }}</th>
                  <th v-for="(vals, costKey) in skill.requiredCost" :key="costKey">
                    {{ costKey }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="stageIdx in skill.stage || 1" :key="stageIdx">
                  <td>{{ t('empireSkillSimulation.stage', {num: stageIdx}) }}</td>
                  <td v-for="(vals, costKey) in skill.requiredCost" :key="costKey">
                    {{ vals[stageIdx - 1] ?? '-' }}
                  </td>
                </tr>
              </tbody>
            </v-table>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>

    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>

    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/empireSkill/${props.id}`)">
        {{ t('codex.empireSkills.lookDetail') }}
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

.skill-mirror-image {
  transform: scaleX(-1);
}

.skill-card-name {
  line-height: 1.2 !important;
}
</style>
