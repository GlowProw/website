<script setup lang="ts">
import {useI18n} from 'vue-i18n'

const emit = defineEmits<{
  (e: 'insert-field', fieldKey: string): void
  (e: 'insert-operator', operator: string): void
}>()

const {t} = useI18n()

// 提示区可点击插入的字段
const tipFields = ['name', 'id', 'category', 'type', 'description', 'tier', 'gearScore']

// 提示区可点击插入的运算符
const tipOperators = [':', '=', '!=', '>', '>=', '<', '<=']
</script>

<template>
  <div>
    <div class="global-search-tips-header text-grey">
      <span class="text-caption text-medium-emphasis">
        <v-icon>mdi-lightbulb-on-10</v-icon>
        {{ t('search.useTip') }}
      </span>
    </div>

    <div class="mt-3">
      <p>{{ t('search.tips.advanced', {example: 'name:item_name id:id1 category:ship type:ships'}) }}</p>

      <ul class="mt-5 text-caption text-grey ml-4">
        <li>{{ t('search.tips.fuzzy') }}: <u class="u">name:龙炮</u> · <u class="u">description:撕裂</u></li>
        <li>{{ t('search.tips.exactId') }}: <u class="u">id=exact_id</u> · <u class="u">name=雷龙炮</u></li>
        <li>{{ t('search.tips.notEqual') }}: <u class="u">category!=ship</u></li>
        <li>{{ t('search.tips.compare') }}: <u class="u">tier&gt;=2</u> · <u class="u">tier&lt;=3</u> · <u class="u">gearScore&gt;100</u></li>
        <li>{{ t('search.tips.category') }}: <u class="u">category:ship,ships</u> {{ t('search.tips.categoryOnly') }}</li>
      </ul>

      <ul class="mt-2 text-caption text-grey ml-4">
        <li>
          {{ t('search.tips.fields') }}:
          <template v-for="(field, index) in tipFields" :key="field">
            <u class="u cursor-pointer" @click="emit('insert-field', field)">{{ field }}</u>
            <template v-if="index < tipFields.length - 1"> · </template>
          </template>
        </li>
        <li>
          {{ t('search.tips.operators') }}:
          <template v-for="(operator, index) in tipOperators" :key="operator">
            <u class="u cursor-pointer" @click="emit('insert-operator', operator)">{{ operator }}</u>
            <template v-if="index < tipOperators.length - 1"> · </template>
          </template>
        </li>
        <li>{{ t('search.tips.combinedFields') }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped lang="less">
.global-search-tips-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
</style>
