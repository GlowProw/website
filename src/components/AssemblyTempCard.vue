<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';

import AccountCardWidget from '@/components/AccountCardWidget.vue';
import AssemblyTouring from '@/components/AssemblyTouring.vue';
import AssemblyWidget from '@/components/AssemblyWidget.vue';
import UserAvatar from '@/components/UserAvatar.vue';

const props = withDefaults(defineProps<{
  item: any;
  showLikes?: boolean;
  perfectDisplay?: boolean;
}>(), {
  showLikes: true,
  perfectDisplay: true,
});

const {t} = useI18n();
const assemblyWidgetRef = ref<any>(null);

// 配装开启点赞时才展示点赞数量
const showLikeStat = computed(() => props.showLikes && props.item?.attr?.isLike !== false);

// 配装开启评论时才展示评论数量
const showCommentStat = computed(() => props.item?.attr?.isComment !== false);

const loadData = () => {
  if (assemblyWidgetRef.value?.onLoad && props.item) {
    assemblyWidgetRef.value
        .setSetting({
          assemblyUseVersion: props.item?.attr?.assemblyUseVersion,
          isShowItemName: props.item?.attr?.isShowItemName,
        })
        .onLoad(props.item?.assembly || {});
  }
};

onMounted(() => {
  nextTick(() => {
    requestAnimationFrame(() => {
      loadData();
    });
  });
});

watch(() => props.item, () => {
  nextTick(() => {
    requestAnimationFrame(() => {
      loadData();
    });
  });
}, {deep: true});

defineExpose({
  assemblyWidgetRef,
  loadData,
});

defineOptions({
  name: 'AssemblyTempCard',
});
</script>

<template>
  <v-card class="card-enlargement-mask-flavor pa-5">
    <v-row class="pt-2 px-1">
      <v-col>
        <router-link :to="`/assembly/browse/${item.uuid}/detail`">
          <div :title="String(item.name || 'none')" class="text-amber text-h4 mb-1 font-weight-bold singe-line">
            {{ item.name || 'none' }}
          </div>
        </router-link>
        <v-row>
          <v-col cols="auto">
            <AccountCardWidget :id="item.userId">
              <router-link
                  v-if="item.userId"
                  :to="`/space/${item.userId}`"
                  class="d-flex align-center text-decoration-none text-high-emphasis">
                <v-card v-if="item.userAvatar" class="mr-1">
                  <UserAvatar size="20" :src="item.userAvatar"></UserAvatar>
                </v-card>
                <span class="u">{{ item.alternativeName || item.username || t('assembly.anonymous') }}</span>
              </router-link>
              <div v-else class="d-flex align-center">
                <v-card v-if="item.userAvatar" class="mr-1">
                  <UserAvatar size="20" :src="item.userAvatar"></UserAvatar>
                </v-card>
                <span class="u">{{ item.alternativeName || item.username || t('assembly.anonymous') }}</span>
              </div>
            </AccountCardWidget>
          </v-col>

          <v-spacer></v-spacer>

          <v-col cols="auto" class="d-flex ga-1 align-center">
            <v-chip v-if="showLikeStat" density="compact" variant="text" :disabled="!!item.isLiked">
              <v-icon color="red">{{ (item.likes || 0) <= 0 ? 'mdi-heart-outline' : 'mdi-heart' }}</v-icon>
              <span class="ml-1 text-red-accent-4">{{ item.likes || 0 }}</span>
            </v-chip>

            <template v-if="showCommentStat">
              <v-divider vertical inset opacity=".2" thickness="1"></v-divider>

              <v-chip v-if="showCommentStat" density="compact" variant="text">
                <v-icon color="amber">{{ (item.commentCount || 0) <= 0 ? 'mdi-comment-outline' : 'mdi-comment' }}</v-icon>
                <span class="ml-1 text-amber">{{ item.commentCount || 0 }}</span>
              </v-chip>
            </template>

            <template v-if="item.browseCount" >
              <v-divider vertical inset opacity=".2" thickness="1"></v-divider>

              <v-chip density="compact" variant="text">
                <v-icon color="blue-grey-lighten-3">{{ (item.browseCount || 0) <= 0 ? 'mdi-eye-outline' : 'mdi-eye' }}</v-icon>
                <span class="ml-1 text-blue-grey-lighten-3">{{ item.browseCount || 0 }}</span>
              </v-chip>
            </template>
          </v-col>
        </v-row>
      </v-col>
    </v-row>

    <v-hover v-slot="{ isHovering, props: hoverProps }">
      <div v-bind="hoverProps" class="position-relative">
        <AssemblyTouring :is-mouse-hover="true">
          <AssemblyWidget
              :readonly="true"
              :perfect-display="perfectDisplay"
              ref="assemblyWidgetRef">
          </AssemblyWidget>
        </AssemblyTouring>
        <router-link :to="`/assembly/browse/${item.uuid}/detail`" target="_blank">
          <v-overlay scrim="#000" contained class="d-flex justify-center align-center" :model-value="!!isHovering">
            <v-icon icon="mdi-open-in-new" size="30"></v-icon>
          </v-overlay>
        </router-link>
      </div>
    </v-hover>

    <slot name="actions"></slot>
  </v-card>
</template>
