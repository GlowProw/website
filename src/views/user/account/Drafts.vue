<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRouter} from "vue-router";

import {useNoticeStore} from "~/stores/noticeStore";

import {confirmDialog, formatDateInUserTimezone} from "@/assets/sripts";
import {
  deleteAssemblyDraft,
  listAssemblyDrafts,
  type AssemblyDraftRecord
} from "@/assets/sripts/assembly_draft";

import AffixContainerView from "@/components/AffixContainerView.vue";
import EmptyView from "@/components/EmptyView.vue";
import Loading from "@/components/Loading.vue";

const {t} = useI18n();
const router = useRouter();
const notice = useNoticeStore();

const loading = ref(false);
const searchQuery = ref('');
const draftList = ref<AssemblyDraftRecord[]>([]);
const selectedIds = ref<string[]>([]);
const currentPage = ref(1);
const pageSize = 10;

onMounted(() => {
  loadDrafts();
});

/**
 * 读取本地全部配装草稿
 */
const loadDrafts = () => {
  loading.value = true;
  try {
    draftList.value = listAssemblyDrafts();
    selectedIds.value = [];
  } finally {
    loading.value = false;
  }
};

/**
 * 格式化草稿时间戳
 *
 * @param time 毫秒时间戳
 */
const formatDate = (time?: number) => {
  if (!time) return '—';
  return formatDateInUserTimezone(time) || '—';
};

/**
 * 获取草稿展示标题
 *
 * @param item 草稿记录
 */
const getDraftTitle = (item: AssemblyDraftRecord) => {
  const publishName = item.publishData?.name?.trim?.();
  if (publishName) return publishName;
  if (!item.isQuick && item.name?.trim?.()) return item.name.trim();
  return item.isQuick ? t('assembly.workshop.quickArchiving') : t('assembly.workshop.untitledDraft');
};

/**
 * 获取草稿类型文案
 *
 * @param item 草稿记录
 */
const getTypeLabel = (item: AssemblyDraftRecord) => {
  return item.draftType === 'edit' ? t('assembly.workshop.draftTypeEdit') : t('assembly.workshop.draftTypeCreate');
};

/**
 * 获取草稿头像图标
 *
 * @param item 草稿记录
 */
const getDraftIcon = (item: AssemblyDraftRecord) => {
  if (item.isQuick) return 'mdi-clock-fast';
  return item.draftType === 'edit' ? 'mdi-pencil-box-outline' : 'mdi-package-variant-closed';
};

/**
 * 过滤后的草稿列表
 */
const filteredList = computed(() => {
  const list = draftList.value || [];
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter((item: AssemblyDraftRecord) => {
    const haystack = [
      getDraftTitle(item),
      getTypeLabel(item),
      item.targetName || '',
      item.targetUuid || '',
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
});

/**
 * 总页数
 */
const totalPages = computed(() => {
  return Math.ceil(filteredList.value.length / pageSize) || 1;
});

/**
 * 当前页分页列表
 */
const pagedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredList.value.slice(start, start + pageSize);
});

// 搜索或删除导致页数减少时，自动回退到有效页码
watch([totalPages, () => searchQuery.value], () => {
  if (currentPage.value > totalPages.value) {
    currentPage.value = totalPages.value;
  }
});

// 搜索过滤后移除已不在列表中的选中项
watch(filteredList, (list) => {
  if (selectedIds.value.length === 0) return;
  const validIds = new Set(list.map((item: AssemblyDraftRecord) => item.id));
  selectedIds.value = selectedIds.value.filter((id: string) => validIds.has(id));
});

/**
 * 当前页是否已全选
 */
const isAllSelected = computed(() => {
  return pagedList.value.length > 0 && pagedList.value.every((item: AssemblyDraftRecord) => selectedIds.value.includes(item.id));
});

/**
 * 切换当前页全选状态
 */
const toggleSelectAll = () => {
  const pageIds = pagedList.value.map((item: AssemblyDraftRecord) => item.id);
  if (isAllSelected.value) {
    selectedIds.value = selectedIds.value.filter((id: string) => !pageIds.includes(id));
  } else {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  }
};

/**
 * 切换单项选中状态
 *
 * @param item 草稿记录
 */
const toggleItem = (item: AssemblyDraftRecord) => {
  const index = selectedIds.value.indexOf(item.id);
  if (index >= 0) {
    selectedIds.value.splice(index, 1);
  } else {
    selectedIds.value.push(item.id);
  }
};

/**
 * 判断指定草稿是否已选中
 *
 * @param item 草稿记录
 */
const isItemSelected = (item: AssemblyDraftRecord) => {
  return selectedIds.value.includes(item.id);
};

/**
 * 批量删除选中的草稿
 */
const onBatchDeleteDrafts = async () => {
  if (selectedIds.value.length === 0) return;
  const confirmed = await confirmDialog({
    title: t('account.drafts.deleteConfirmTitle'),
    message: t('account.drafts.deleteBatchConfirm', {count: selectedIds.value.length}),
    confirmText: t('basic.button.delete'),
    cancelText: t('basic.button.cancel'),
    destructive: true,
  });
  if (!confirmed) return;

  selectedIds.value.forEach((id: string) => {
    deleteAssemblyDraft(id);
  });
  notice.success(t('account.drafts.deleteSuccess'));
  loadDrafts();
};

/**
 * 编辑草稿：新建发布草稿跳转新建页，已有配装编辑草稿跳转对应编辑页并携带草稿标识
 *
 * @param item 草稿记录
 */
const onEditDraft = (item: AssemblyDraftRecord) => {
  if (item.draftType === 'edit' && item.targetUuid) {
    router.push({
      name: 'AssemblyEdit',
      params: {uid: item.targetUuid},
      query: {draft: item.id}
    });
    return;
  }
  router.push({
    name: 'AssemblyWorkshop',
    query: {draft: item.id}
  });
};

/**
 * 删除草稿
 *
 * @param item 草稿记录
 */
const onDeleteDraft = async (item: AssemblyDraftRecord) => {
  const confirmed = await confirmDialog({
    title: t('account.drafts.deleteConfirmTitle'),
    message: t('account.drafts.deleteConfirm', {name: getDraftTitle(item)}),
    confirmText: t('basic.button.delete'),
    cancelText: t('basic.button.cancel'),
    destructive: true,
  });
  if (!confirmed) return;

  deleteAssemblyDraft(item.id);
  notice.success(t('account.drafts.deleteSuccess'));
  loadDrafts();
};

defineOptions({
  name: 'AccountDrafts'
});
</script>

<template>
  <div class="position-relative">
    <v-overlay :model-value="loading" contained :z-index="10" class="d-flex align-center justify-center">
      <Loading size="50"></Loading>
    </v-overlay>

    <!-- 操作头 S -->
    <AffixContainerView>
      <template #default="{isAffix}">
        <v-card class="d-flex align-center justify-space-between flex-wrap ga-2 pa-2"
                :class="{'img img-wrap':isAffix}"
                :variant="isAffix ? 'flat' : 'text'">
          <div class="d-flex align-center flex-wrap ga-2">
            <!-- 全选复选框 -->
            <v-checkbox-btn
                v-if="pagedList.length > 0"
                :model-value="isAllSelected"
                :indeterminate="selectedIds.length > 0 && !isAllSelected"
                @click.stop="toggleSelectAll"
                class="mx-2">
              <template v-slot:label>
                <p
                    class="text-body-2 font-weight-medium cursor-pointer user-select-none singe-line"
                    @click="toggleSelectAll">
                  {{ t('account.selectAll') }}
                </p>
              </template>
            </v-checkbox-btn>

            <span v-if="selectedIds.length > 0" class="font-weight-bold">
              {{ t('account.itemsSelected', {count: selectedIds.length}) }}
            </span>

            <!-- 批量删除按钮 -->
            <v-btn
                v-if="selectedIds.length > 0"
                variant="tonal"
                color="error"
                prepend-icon="mdi-delete"
                @click="onBatchDeleteDrafts">
              {{ t('basic.button.delete') }}
            </v-btn>

            <v-text-field
                v-if="selectedIds.length <= 0"
                v-model="searchQuery"
                prepend-inner-icon="mdi-magnify"
                :placeholder="t('basic.button.search')"
                density="compact"
                variant="outlined"
                hide-details
                clearable
                style="width: 220px;"
                class="flex-shrink-0">
            </v-text-field>

            <v-chip
                v-if="filteredList.length > 0 && selectedIds.length <= 0"
                size="small"
                variant="tonal"
                color="amber">
              {{ t('account.drafts.total', {count: filteredList.length}) }}
            </v-chip>
          </div>

          <v-spacer></v-spacer>

          <!-- 右侧操作区：桌面端平铺 S -->
          <div class="d-none d-sm-flex align-center ga-2">
            <v-btn
                variant="flat"
                @click="loadDrafts"
                :loading="loading">
              <v-icon>mdi-refresh</v-icon>
            </v-btn>
          </div>
          <!-- 右侧操作区：桌面端平铺 E -->

          <!-- 右侧操作区：移动端三点菜单 S -->
          <div class="d-flex d-sm-none align-center ga-1">
            <v-menu location="bottom end">
              <template v-slot:activator="{ props: menuProps }">
                <v-btn
                    v-bind="menuProps"
                    icon="mdi-dots-vertical"
                    size="small"
                    variant="text">
                </v-btn>
              </template>
              <v-list min-width="160" class="pa-1" border rounded="lg">
                <v-list-item
                    prepend-icon="mdi-refresh"
                    @click="loadDrafts"
                    :title="t('basic.button.refresh')"
                    :disabled="loading">
                </v-list-item>
              </v-list>
            </v-menu>
          </div>
          <!-- 右侧操作区：移动端三点菜单 E -->
        </v-card>
      </template>
    </AffixContainerView>
    <!-- 操作头 E -->

    <!-- 草稿管理列表 S -->
    <div v-if="pagedList.length > 0">
      <v-list lines="three" variant="text" class="bg-transparent">
        <template v-for="(i, index) in pagedList" :key="i.id">
          <v-list-item>
            <template v-slot:prepend>
              <div class="d-flex align-center">
                <v-checkbox-btn
                    :model-value="isItemSelected(i)"
                    @click.stop="toggleItem(i)"
                    class="mr-2 flex-shrink-0">
                </v-checkbox-btn>
                <v-avatar size="50" rounded="lg" color="surface-variant" class="mr-3 flex-shrink-0">
                  <v-icon size="24" color="amber">{{ getDraftIcon(i) }}</v-icon>
                </v-avatar>
              </div>
            </template>

            <template v-slot:title>
              <div class="d-flex align-center flex-wrap ga-2">
                <p class="font-weight-bold">{{ getDraftTitle(i) }}</p>
                <v-chip
                    size="x-small"
                    :color="i.draftType === 'edit' ? 'info' : 'amber'"
                    variant="tonal">
                  {{ getTypeLabel(i) }}
                </v-chip>
                <v-chip
                    v-if="i.isQuick"
                    size="x-small"
                    color="grey"
                    variant="tonal">
                  {{ t('account.drafts.quickDraft') }}
                </v-chip>
              </div>
            </template>

            <template v-slot:subtitle>
              <div class="d-flex align-center flex-wrap ga-2 mt-2">
                <p class="d-flex align-center">
                  <v-icon size="14" class="mr-1">mdi-clock-plus-outline</v-icon>
                  {{ t('account.drafts.createdAt') }}: {{ formatDate(i.createdAt) }}
                </p>
                <v-divider vertical inset class="mx-1"></v-divider>
                <p class="d-flex align-center">
                  <v-icon size="14" class="mr-1">mdi-clock-edit-outline</v-icon>
                  {{ t('account.drafts.updatedAt') }}: {{ formatDate(i.updatedAt) }}
                </p>
                <template v-if="i.draftType === 'edit' && (i.targetName || i.targetUuid)">
                  <v-divider vertical inset class="mx-1"></v-divider>
                  <p class="d-flex align-center min-width-0">
                    <v-icon size="14" class="mr-1">mdi-link-variant</v-icon>
                    {{ t('account.drafts.target') }}:
                    <span class="text-truncate ml-1">{{ i.targetName || i.targetUuid }}</span>
                  </p>
                </template>
              </div>
            </template>

            <template v-slot:append>
              <v-menu location="bottom end">
                <template v-slot:activator="{ props }">
                  <v-btn
                      v-bind="props"
                      size="small"
                      variant="text"
                      icon="mdi-dots-vertical">
                  </v-btn>
                </template>
                <v-list min-width="200" class="pa-1" border rounded="lg">
                  <v-list-item
                      prepend-icon="mdi-pencil"
                      @click="onEditDraft(i)">
                    <v-list-item-title>{{ t('account.drafts.continueEdit') }}</v-list-item-title>
                  </v-list-item>

                  <v-divider class="my-1"></v-divider>

                  <v-list-item
                      prepend-icon="mdi-delete"
                      class="text-error"
                      @click="onDeleteDraft(i)">
                    <v-list-item-title>{{ t('basic.button.delete') }}</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </template>
          </v-list-item>
          <v-divider inset v-if="index < pagedList.length - 1"></v-divider>
        </template>
      </v-list>

      <!-- 分页器 S -->
      <div
          v-if="totalPages > 1"
          class="d-flex justify-center mt-4">
        <v-pagination
            v-model="currentPage"
            :length="totalPages"
            :total-visible="5"
            density="comfortable"
            size="small">
        </v-pagination>
      </div>
      <!-- 分页器 E -->
    </div>

    <div class="text-center py-12" v-else>
      <EmptyView></EmptyView>
    </div>
    <!-- 草稿管理列表 E -->
  </div>
</template>

<style scoped lang="less">
.min-width-0 {
  min-width: 0;
}
</style>
