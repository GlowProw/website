import {getCurrentLang} from "@/config/languages";
import type {CodexNavItem} from "@/assets/types/App";

export interface AppCodexGroupChild {
    title: string;
    value: string;
    to: string;
    icon?: string;
}

export interface AppCodexGroup {
    title: string;
    value: string;
    children: AppCodexGroupChild[];
}

/**
 * 手稿导航
 */
export default class AppCodexNav {
    lang = getCurrentLang();

    codex: AppCodexGroup[] = [
        {
            title: 'codex.navs.shipsAndCaptainTools.name',
            value: 'shipsAndCaptainTools',
            children: [
                {
                    title: 'codex.navs.ships.name',
                    value: 'ships',
                    to: `/${this.lang}/codex/ships`
                },
                {
                    title: 'codex.navs.captainTools.name',
                    value: 'captainTools',
                    to: `/${this.lang}/codex/items?type=tool`
                }
            ]
        },
        {
            title: 'codex.navs.weapons.name',
            value: 'weapons',
            children: [
                {
                    title: 'codex.navs.allDeckWeapons.name',
                    value: 'allDeckWeapons',
                    to: `/${this.lang}/codex/items?type=culverin,demicannon`
                },
                {
                    title: 'codex.navs.topDeckWeapons.name',
                    value: 'topDeckWeapons',
                    to: `/${this.lang}/codex/items?type=longGun,bombard,torpedo`
                },
                {
                    title: 'codex.navs.bowWeapons.name',
                    value: 'bowWeapons',
                    to: `/${this.lang}/codex/items?type=ballista,seaFire`
                },
                {
                    title: 'codex.navs.auxiliaryWeapons.name',
                    value: 'auxiliaryWeapons',
                    to: `/${this.lang}/codex/items?type=mortar,rocket,springloader`
                }
            ]
        },
        {
            title: 'codex.navs.armor.name',
            value: 'armor',
            children: [
                {
                    title: 'codex.navs.hullArmor.name',
                    value: 'hullArmor',
                    to: `/${this.lang}/codex/items?type=armor`
                },
            ]
        },
        {
            title: 'codex.navs.furnTure.name',
            value: 'furnTure',
            children: [
                {
                    title: 'codex.navs.majorFurniture.name',
                    value: 'majorFurniture',
                    to: `/${this.lang}/codex/items?type=majorFurniture`
                },
                {
                    title: 'codex.navs.offensiveFurnTure.name',
                    value: 'offensiveFurnTure',
                    to: `/${this.lang}/codex/items?type=offensiveFurniture`
                },
                {
                    title: 'codex.navs.utilityFurnTure.name',
                    value: 'utilityFurnTure',
                    to: `/${this.lang}/codex/items?type=utilityFurniture`
                },
            ]
        },
        {
            title: 'codex.navs.materials.name',
            value: 'materials',
            children: [
                {
                    title: 'codex.navs.rawMaterials.name',
                    value: 'rawMaterials',
                    to: `/${this.lang}/codex/materials?category=raw`
                },
                {
                    title: 'codex.navs.refinedMaterials.name',
                    value: 'refinedMaterials',
                    to: `/${this.lang}/codex/materials?category=refined`
                },
                {
                    title: 'codex.navs.specializedMaterials.name',
                    value: 'specializedMaterials',
                    to: `/${this.lang}/codex/materials?category=specialized`
                },
                {
                    title: 'codex.navs.exoticMaterials.name',
                    value: 'exoticMaterials',
                    to: `/${this.lang}/codex/materials?category=exotic`
                },
                {
                    title: 'codex.navs.helmMaterials.name',
                    value: 'helmMaterials',
                    to: `/${this.lang}/codex/materials?category=helm`
                },
                {
                    title: 'codex.navs.scrapMaterials.name',
                    value: 'scrapMaterials',
                    to: `/${this.lang}/codex/materials?category=scrap`
                },
            ]
        },
        {
            title: 'codex.navs.provisions.name',
            value: 'provisions',
            children: [
                {
                    title: 'codex.navs.shipSupplies.name',
                    value: 'shipSupplies',
                    to: `/${this.lang}/codex/items?type=ammunition,consumable`
                },
                {
                    title: 'codex.navs.crewProvision.name',
                    value: 'crewProvision',
                    to: `/${this.lang}/codex/items?type=consumable`
                },
            ]
        },
        {
            title: 'codex.navs.commodities.name',
            value: 'commodities',
            children: [
                {
                    title: 'codex.navs.localFactionCommodities.name',
                    value: 'localFactionCommodities',
                    to: `/${this.lang}/codex/commodities?category=localFaction`
                },
                {
                    title: 'codex.navs.megaCorpCommodities.name',
                    value: 'megaCorpCommodities',
                    to: `/${this.lang}/codex/commodities?category=megacorp`
                },
                {
                    title: 'codex.navs.kingpinCommodities.name',
                    value: 'kingpinCommodities',
                    to: `/${this.lang}/codex/commodities?category=kingpin`
                },
                {
                    title: 'codex.navs.theHelmItems.name',
                    value: 'theHelmItems',
                    to: `/${this.lang}/codex/commodities?category=theHelm`
                },
                {
                    title: 'codex.navs.currency.name',
                    value: 'currency',
                    to: `/${this.lang}/codex/materials?category=currency`
                },
            ]
        },
        {
            title: 'codex.navs.modificationsAndUltimates.name',
            value: 'modificationsAndUltimates',
            children: [
                {
                    title: 'codex.ultimates.title',
                    value: 'ultimates',
                    to: `/${this.lang}/codex/ultimates`,
                    icon: 'mdi-lightning-bolt-circle'
                },
                {
                    title: 'codex.modifications.title',
                    value: 'modifications',
                    to: `/${this.lang}/codex/modifications`,
                    icon: 'mdi-tune-variant'
                }
            ]
        },
        {
            title: 'codex.navs.cosmeticsAndSets.name',
            value: 'cosmeticsAndSets',
            children: [
                {
                    title: 'codex.cosmetics.title',
                    value: 'cosmetics',
                    to: `/${this.lang}/codex/cosmetics`,
                    icon: 'mdi-tshirt-crew-outline'
                },
                {
                    title: 'codex.sets.title',
                    value: 'sets',
                    to: `/${this.lang}/codex/sets`,
                    icon: 'mdi-shape-plus'
                }
            ]
        },
        {
            title: 'codex.navs.skillsAndMasterys.name',
            value: 'skillsAndMasterys',
            children: [
                {
                    title: 'codex.masterys.title',
                    value: 'masterys',
                    to: `/${this.lang}/codex/masterys`,
                    icon: 'mdi-star-shooting-outline'
                },
                {
                    title: 'codex.empireSkills.title',
                    value: 'empireSkills',
                    to: `/${this.lang}/codex/empireSkills`,
                    icon: 'mdi-crown-outline'
                }
            ]
        },
        {
            title: 'codex.navs.worldAndExploration.name',
            value: 'worldAndExploration',
            children: [
                {
                    title: 'codex.treasureMaps.title',
                    value: 'treasureMaps',
                    to: `/${this.lang}/codex/treasureMaps`,
                    icon: 'mdi-map-search-outline'
                },
                {
                    title: 'codex.mapLocations.title',
                    value: 'mapLocations',
                    to: `/${this.lang}/codex/mapLocations`,
                    icon: 'mdi-map-marker-radius-outline'
                },
                {
                    title: 'codex.npcs.title',
                    value: 'npcs',
                    to: `/${this.lang}/codex/npcs`,
                    icon: 'mdi-account-tie'
                },
                {
                    title: 'codex.enemies.title',
                    value: 'enemies',
                    to: `/${this.lang}/codex/enemies`,
                    icon: 'mdi-skull-crossbones'
                }
            ]
        }
    ];

    nav: CodexNavItem[] = [
        {
            title: 'codex.ships.title',
            to: `/${this.lang}/codex/ships`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.ultimates.title',
            to: `/${this.lang}/codex/ultimates`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.modifications.title',
            to: `/${this.lang}/codex/modifications`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.items.title',
            to: `/${this.lang}/codex/items`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.cosmetics.title',
            to: `/${this.lang}/codex/cosmetics`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.sets.title',
            to: `/${this.lang}/codex/sets`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.materials.title',
            to: `/${this.lang}/codex/materials`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.commodities.title',
            to: `/${this.lang}/codex/commodities`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },

        {
            title: 'codex.masterys.title',
            to: `/${this.lang}/codex/masterys`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            type: 'divider',
            class: 'my-2'
        },
        {
            title: 'codex.empireSkills.title',
            to: `/${this.lang}/codex/empireSkills`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.quests.title',
            to: `/${this.lang}/quest`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.treasureMaps.title',
            to: `/${this.lang}/codex/treasureMaps`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.mapLocations.title',
            to: `/${this.lang}/codex/mapLocations`,
            prependIcon: 'mdi-format-list-bulleted-type'
        },
        {
            title: 'codex.npcs.title',
            to: `/${this.lang}/codex/npcs`,
            prependIcon: 'mdi-format-list-bulleted-type',
            badge: 'BETA'
        },
        {
            title: 'codex.enemies.title',
            to: `/${this.lang}/codex/enemies`,
            prependIcon: 'mdi-skull-crossbones'
        },
        {
            title: 'search.title',
            to: `/${this.lang}/search`,
            prependIcon: 'mdi-magnify',
            appendIcon: 'mdi-open-in-new',
            variant: 'tonal',
            slim: true,
            class: 'mt-5'
        }
    ];

    other = [];
}
