<script setup lang="ts">
import {storeToRefs} from "pinia";
import {computed} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import languagesConfig, {DEFAULT_LANG, setCurrentLang, SUPPORTED_LANGS} from "@/config/languages";
import {useAppStore} from "~/stores/appStore";
import {useMessagesDrawerStore} from "~/stores/messagesDrawerStore";
import {useMessagesUnreadStore} from "~/stores/messagesUnreadStore";
import {useAuthStore} from "~/stores/userAccountStore";

import {apis, storage} from "@/assets/sripts";
import {accountMenuGroups} from "@/assets/sripts/nav_menu";
import type {HeaderAccountType} from "@/assets/types/User";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import UserAvatar from "@/components/UserAvatar.vue";

const authStore = useAuthStore(),
    {t, locale} = useI18n(),
    route = useRoute(),
    router = useRouter(),
    props = defineProps<{ type: HeaderAccountType }>()

// 未读数统一由全局状态机轮询，多个 HeaderAccount 实例共享同一份数据、同一个定时器
const unreadStore = useMessagesUnreadStore();
const {unreadCount} = storeToRefs(unreadStore);
unreadStore.start();

// 全局私信侧边抽屉
const messagesDrawerStore = useMessagesDrawerStore();
const appStore = useAppStore();

/**
 * 打开私信侧边抽屉
 */
const openMessagesDrawer = (): void => {
  appStore.headerDrawer = false;
  messagesDrawerStore.setOpen(true);
};

const languages = languagesConfig.child;
const currentLang = computed(() => locale.value || DEFAULT_LANG);

// 语言切换逻辑与设置页 i18nWidget 保持一致：落本地、换 locale、替换路由语言前缀
const onChangeLang = (targetLang: string): void => {
  if (!targetLang || targetLang === locale.value) return;

  storage.local.set('lang', {value: targetLang});
  locale.value = targetLang;
  setCurrentLang(targetLang);

  const currentPath = route.path || '/';
  const langRegex = new RegExp('^/(' + SUPPORTED_LANGS.join('|') + ')');
  const cleanPath = currentPath.replace(langRegex, '') || '';
  const newPath = `/${targetLang}${cleanPath.startsWith('/') ? cleanPath : (cleanPath ? '/' + cleanPath : '')}`;

  const newQuery = {...route.query};
  delete newQuery.lang;

  router.replace({
    path: newPath,
    query: newQuery,
    hash: route.hash,
  }).catch(() => {
  });
};

/**
 * 退出登录并返回首页
 * 先通知服务端吊销会话，令牌即使被复制也会立刻失效；失败也照常清本地状态
 */
const onLogout = async (): Promise<void> => {
  await apis.userApi().signout();
  authStore.logout();
  router.push('/').catch(() => {
  });
};
</script>

<template>
  <div>
    <template v-if="type == 'header'">
      <div class="hidden-sm d-flex align-center ga-1">
        <!-- 头像菜单 -->
        <v-menu v-if="authStore.isLogin"
                open-on-hover
                :open-on-click="false"
                location="bottom end"
                :close-on-content-click="true">
          <template v-slot:activator="{ props: menuProps }">
            <v-icon-btn
                class="rounded-circle"
                :to="{ name: 'AccountInformation' }"
                v-bind="menuProps">
              <UserAvatar :src="authStore.user.userAvatar" v-if="authStore.user.userAvatar" :size="40"></UserAvatar>
              <v-avatar color="grey-darken-2" size="40" v-else>
                <span>{{ authStore.currentUser[0].toUpperCase() || 'U' }}</span>
              </v-avatar>
            </v-icon-btn>
          </template>

          <v-list min-width="260" class="pa-1" border rounded="lg">
            <v-menu v-for="group in accountMenuGroups"
                    :key="group.value"
                    open-on-hover
                    :open-on-click="false"
                    location="left top">
              <template v-slot:activator="{ props: groupProps }">
                <v-list-item v-bind="groupProps"
                             :to="{ name: group.route }"
                             :prepend-icon="group.icon"
                             rounded="lg">
                  <v-list-item-title>{{ t(group.name) }}</v-list-item-title>
                  <template v-slot:append>
                    <v-icon icon="mdi-chevron-right" size="small" class="opacity-60"></v-icon>
                  </template>
                </v-list-item>
              </template>
              <v-list min-width="230" class="header-account-submenu pa-1" border rounded="lg">
                <v-list-item v-for="child in group.children"
                             :key="child.value"
                             :to="{ name: child.value }"
                             :prepend-icon="child.icon"
                             rounded="lg">
                  <v-list-item-title>{{ t(child.name) }}</v-list-item-title>
                </v-list-item>
              </v-list>
            </v-menu>

            <v-divider class="my-1"></v-divider>

            <v-list-item :to="{ name: 'AccountMessages' }"
                         prepend-icon="mdi-message-text-outline" rounded="lg">
              <v-list-item-title>{{ t('header.accountMenu.messageCenter') }}</v-list-item-title>
              <template v-slot:append v-if="unreadCount > 0">
                <span class="unread-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
              </template>
            </v-list-item>

            <v-list-item :to="{ path: '/setting/subscriptions' }"
                         prepend-icon="mdi-crown-outline" rounded="lg">
              <v-list-item-title>{{ t('header.accountMenu.subscriptions') }}</v-list-item-title>
            </v-list-item>

            <v-divider class="my-1"></v-divider>

            <!-- 切换语言 S -->
            <v-menu open-on-hover :open-on-click="false" location="left top">
              <template v-slot:activator="{ props: subProps }">
                <v-list-item v-bind="subProps" prepend-icon="mdi-translate" rounded="lg">
                  <v-list-item-title>{{ t('header.accountMenu.switchLanguage') }}</v-list-item-title>
                  <template v-slot:append>
                    <v-icon icon="mdi-chevron-right" size="small" class="opacity-60"></v-icon>
                  </template>
                </v-list-item>
              </template>
              <v-list min-width="200" class="header-account-submenu pa-1" border rounded="lg">
                <v-list-item v-for="langItem in languages"
                             :key="langItem.value"
                             rounded="lg"
                             @click="onChangeLang(langItem.value)">
                  <v-list-item-title>{{ langItem.label }}</v-list-item-title>
                  <template v-slot:append>
                    <v-icon v-if="langItem.value === currentLang"
                            icon="mdi-check" size="small" color="amber"></v-icon>
                  </template>
                </v-list-item>
              </v-list>
            </v-menu>
            <!-- 切换语言 E -->

            <v-divider class="my-1"></v-divider>

            <v-list-item prepend-icon="mdi-logout"
                         color="error" rounded="lg"
                         @click="onLogout">
              <v-list-item-title>{{ t('header.accountMenu.logout') }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>

        <v-btn block variant="text" to="/account/signin" v-else>
          {{ t('signin.title') }}
        </v-btn>

        <!-- 私信入口 -->
        <v-btn icon v-if="authStore.isLogin"
               :aria-label="t('header.accountMenu.messageCenter')"
               @click="openMessagesDrawer">
          <v-badge v-if="unreadCount > 0" :content="unreadCount > 99 ? '99+' : unreadCount" color="red" floating dot>
            <v-icon icon="mdi-message-outline"></v-icon>
          </v-badge>
          <v-icon v-else icon="mdi-message-outline"></v-icon>
        </v-btn>
      </div>
    </template>

    <template v-if="type == 'header-drawer'">
      <template v-if="authStore.isLogin">
        <v-list-item link rounded="lg"
                     :to="{ name: 'AccountInformation' }"
                     @click="appStore.headerDrawer = false">
          <span class="u font-weight-bold">{{ authStore.currentUser.toUpperCase() }}</span>
          <template v-slot:prepend>
            <ItemSlotBase size="40px" class="mr-2 ga-3 d-flex align-center justify-center">
              <UserAvatar :src="authStore.user.userAvatar" v-if="authStore.user.userAvatar" :size="40"></UserAvatar>
              <span v-else>{{ authStore.currentUser[0].toUpperCase() || 'U' }}</span>
            </ItemSlotBase>
          </template>
        </v-list-item>

        <v-list-group v-for="group in accountMenuGroups"
                      :key="group.value"
                      :value="group.value">
          <template v-slot:activator="{ props: groupProps }">
            <v-list-item v-bind="groupProps" rounded="lg">
              <template v-slot:prepend>
                <ItemSlotBase size="40px" class="mr-2 d-flex align-center justify-center">
                  <v-icon :icon="group.icon"></v-icon>
                </ItemSlotBase>
              </template>
              <v-list-item-title>{{ t(group.name) }}</v-list-item-title>
            </v-list-item>
          </template>
          <v-list-item v-for="child in group.children"
                       :key="child.value"
                       :to="{ name: child.value }"
                       rounded="lg"
                       @click="appStore.headerDrawer = false">
            <template v-slot:prepend>
              <ItemSlotBase size="40px" class="mr-2 d-flex align-center justify-center">
                <v-icon :icon="child.icon" size="20"></v-icon>
              </ItemSlotBase>
            </template>
            <v-list-item-title>{{ t(child.name) }}</v-list-item-title>
          </v-list-item>
        </v-list-group>
      </template>

      <template v-else>
        <v-list-item link href="/account/signin" target="_blank">
          {{ t('signin.title') }}
          <template v-slot:prepend>
            <ItemSlotBase size="40px" class="mr-2 d-flex align-center justify-center">
              <v-icon icon="mdi-open-in-new" size="25"></v-icon>
            </ItemSlotBase>
          </template>
        </v-list-item>
      </template>
    </template>
  </div>
</template>

<style scoped lang="less">
.unread-badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: rgb(var(--v-theme-error));
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.header-account-submenu {
  :deep(.v-list-item) {
    min-height: 40px;
    padding: 6px 12px;
  }

  :deep(.v-list-item + .v-list-item) {
    margin-top: 2px;
  }
}
</style>
