<script setup lang="ts">
import {ref} from "vue";
import {Editor} from "@tiptap/vue-3";
import {useI18n} from "vue-i18n";

const props = defineProps({
      editor: {
        type: Editor,
      }
    }),
    {t} = useI18n(),
    emit = defineEmits(['finish', 'close'])

let show = ref(false),
    data = ref({
      href: '',
      text: ''
    })

const onFinish = () => {
  const href = data.value.href?.trim() || ''
  if (!href) return

  const text = data.value.text?.trim() || href

  onPanelToggle()
  emit('finish', href, text)
}

/**
 * 打开面板
 */
const openPanel = (href: string = '', text: string = '') => {
  const trimmedText = (text || '').trim()
  const trimmedHref = (href || '').trim()

  data.value.text = trimmedText
  if (trimmedHref) {
    data.value.href = trimmedHref
  } else if (/^https?:\/\//i.test(trimmedText)) {
    data.value.href = trimmedText
  } else {
    data.value.href = ''
  }

  if (!show.value) {
    onPanelToggle()
  }
}

/**
 * 面板开关
 */
const onPanelToggle = () => {
  show.value = !show.value

  if (show.value === false)
    emit('close')
}

const onClose = () => {
  onPanelToggle()
  emit('close')
}

defineOptions({
  name: 'LinkView'
})

defineExpose({
  openPanel,
  onPanelToggle,
  onClose,
})
</script>

<template>
  <v-dialog v-model="show"
            class="link"
            :transitionNames="['fade']"
            :width="600"
            :mask="true"
            :closable="true"
            @update:modelValue="(status) => !status ? onClose() : null"
            sticky
            transfer
            footer-hide>
    <v-card border rounded="lg">
      <v-card-title class="py-10 text-center rounded-lg bg-black ma-2 mb-4">
        <v-icon size="80">mdi-link</v-icon>
      </v-card-title>

      <v-card-text>
        <v-text-field
            v-model="data.href"
            maxlength="2048"
            label="Href"
            placeholder="https://example.com"
            variant="outlined"
            density="comfortable"
            prepend-inner-icon="mdi-link"
            class="mb-3"
            @keyup.enter="onFinish"></v-text-field>
        <v-text-field
            v-model="data.text"
            maxlength="200"
            label="Href Text"
            placeholder="链接展示文字"
            variant="outlined"
            density="comfortable"
            prepend-inner-icon="mdi-format-text"
            @keyup.enter="onFinish"></v-text-field>
      </v-card-text>

      <v-card-actions class="px-4 pb-4">
        <v-spacer></v-spacer>
        <v-btn variant="text" @click="onClose">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn color="amber" variant="flat" :disabled="!data.href?.trim()" @click="onFinish">{{ t('basic.button.submit') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">

</style>
