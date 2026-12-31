import type {AccountNavGroup, PrimaryNavItem} from "@/assets/types/Ui";

/**
 * 账户与空间共用的一级导航配置
 * 新增或调整一级菜单只需要改这里，两个页面会自动同步
 */
export const primaryNavItems: PrimaryNavItem[] = [
  {
    value: 'MeAccount',
    name: 'account.title',
    route: 'AccountInformation'
  },
  {
    value: 'MeDataCenter',
    name: 'account.dataCenter.title',
    route: 'AccountDataCenter'
  },
  {
    value: 'MeMessageCenter',
    name: 'account.messages.messageCenterTitle',
    route: 'AccountMessages'
  },
  {
    value: 'MeSecurity',
    name: 'account.securityCenter.title',
    route: 'AccountSecurity'
  },
  {
    value: 'MeBot',
    name: 'account.bot.title',
    route: 'AccountBotGuide'
  },
  {
    value: 'MeSpace',
    name: 'space.title',
    route: 'SpaceHome'
  }
];

/**
 * 头像菜单、左侧抽屉与页脚共用的账户空间菜单配置
 * 一级菜单对应账户中心入口，二级菜单对应各模块下的具体页面
 */
export const accountMenuGroups: AccountNavGroup[] = [
  {
    value: 'MeAccount',
    name: 'account.title',
    route: 'AccountInformation',
    path: '/account/information',
    icon: 'mdi-account-circle-outline',
    children: [
      {
        value: 'AccountInformation',
        name: 'account.information.title',
        icon: 'mdi-card-account-details-outline'
      },
      {
        value: 'AccountProfilePicture',
        name: 'account.profile-picture.title',
        icon: 'mdi-face-man-profile'
      },
      {
        value: 'AccountAchievements',
        name: 'account.achievements.title',
        icon: 'mdi-trophy-outline'
      },
      {
        value: 'AccountCollectionStats',
        name: 'account.collectionStats.title',
        icon: 'mdi-chart-donut'
      },
      {
        value: 'AccountCheckin',
        name: 'account.signin.title',
        icon: 'mdi-calendar-check'
      },
      {
        value: 'AccountMedia',
        name: 'account.media.title',
        icon: 'mdi-image-multiple-outline'
      },
      {
        value: 'AccountOrders',
        name: 'account.orders.title',
        icon: 'mdi-receipt-text-outline'
      }
    ]
  },
  {
    value: 'MeDataCenter',
    name: 'account.dataCenter.title',
    route: 'AccountDataCenter',
    path: '/account/data-center',
    icon: 'mdi-chart-line',
    children: [
      {
        value: 'AccountDataCenter',
        name: 'account.dataCenter.overview.title',
        icon: 'mdi-chart-line'
      },
      {
        value: 'AccountAssemblys',
        name: 'account.myAssembly',
        icon: 'mdi-package-variant-closed'
      },
      {
        value: 'AccountDrafts',
        name: 'account.myDraft',
        icon: 'mdi-file-document-edit-outline'
      },
      {
        value: 'AccountRankingDesigned',
        name: 'account.myRankingDesigned',
        icon: 'mdi-format-list-numbered'
      },
      {
        value: 'AccountComments',
        name: 'account.myComment',
        icon: 'mdi-comment-text-multiple-outline'
      },
      {
        value: 'AccountTeamUps',
        name: 'account.myTeamup',
        icon: 'mdi-account-group-outline'
      },
      {
        value: 'AccountMaps',
        name: 'account.myMap',
        icon: 'mdi-map-marker-multiple-outline'
      },
      {
        value: 'AccountSmugglersReport',
        name: 'account.mySmugglersReport',
        icon: 'mdi-file-document-outline'
      },
      {
        value: 'AccountTrash',
        name: 'account.trash',
        icon: 'mdi-delete-empty-outline'
      }
    ]
  },
  {
    value: 'MeSecurity',
    name: 'account.securityCenter.title',
    route: 'AccountBindings',
    path: '/account/security/bindings',
    icon: 'mdi-shield-lock-outline',
    children: [
      {
        value: 'AccountBindings',
        name: 'account.bindings.title',
        icon: 'mdi-link-variant'
      },
      {
        value: 'AccountSessions',
        name: 'account.sessions.title',
        icon: 'mdi-devices'
      },
      {
        value: 'AccountTwoFactor',
        name: 'account.twoFactor.title',
        icon: 'mdi-shield-lock-outline'
      }
    ]
  },
  {
    value: 'MeBot',
    name: 'account.bot.title',
    route: 'AccountBotGuide',
    path: '/account/bot/guide',
    icon: 'mdi-robot-outline',
    children: [
      {
        value: 'AccountBotGuide',
        name: 'account.bot.guide.title',
        icon: 'mdi-compass-outline'
      },
      {
        value: 'AccountBotOverview',
        name: 'account.bot.overview.title',
        icon: 'mdi-chart-donut'
      },
      {
        value: 'AccountBotManage',
        name: 'account.bot.manage.title',
        icon: 'mdi-robot-outline'
      }
    ]
  },
  {
    value: 'MeSpace',
    name: 'space.title',
    route: 'SpaceHome',
    path: '/space',
    icon: 'mdi-dock-window',
    children: [
      {
        value: 'SpaceHome',
        name: 'space.overview.title',
        icon: 'mdi-view-dashboard-outline'
      },
      {
        value: 'SpaceAssemblys',
        name: 'assembly.title',
        icon: 'mdi-palette-outline'
      },
      {
        value: 'SpaceRankings',
        name: 'rankingDesignedItems.title',
        icon: 'mdi-format-list-numbered'
      },
      {
        value: 'SpaceTeamups',
        name: 'teamUp.title',
        icon: 'mdi-bullhorn-outline'
      }
    ]
  }
];
