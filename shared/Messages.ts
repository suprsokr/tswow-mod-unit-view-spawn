// Message IDs - Use unique IDs that don't conflict with other modules
export const SEARCH_REQUEST_ID = 200;
export const SEARCH_RESULT_ID = 201;
export const SPAWN_REQUEST_ID = 202;
export const SPAWN_RESPONSE_ID = 203;
export const SPAWN_AT_CURSOR_REQUEST_ID = 204;
export const SPAWNER_SPELL_ID_MESSAGE_ID = 205;

/**
 * Client -> Server: Request to search for creatures by name
 */
export class SearchRequestMessage {
    nameFilter: string = "";
    minLevel: number = 0;
    maxLevel: number = 0;
    creatureType: number = -1; // -1 = all types

    constructor(nameFilter: string = "", minLevel: number = 0, maxLevel: number = 0, creatureType: number = -1) {
        this.nameFilter = nameFilter;
        this.minLevel = minLevel;
        this.maxLevel = maxLevel;
        this.creatureType = creatureType;
    }

    read(read: TSPacketRead): void {
        this.nameFilter = read.ReadString();
        this.minLevel = read.ReadUInt8();
        this.maxLevel = read.ReadUInt8();
        this.creatureType = read.ReadInt8();
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SEARCH_REQUEST_ID, 0);
        packet.WriteString(this.nameFilter);
        packet.WriteUInt8(this.minLevel);
        packet.WriteUInt8(this.maxLevel);
        packet.WriteInt8(this.creatureType);
        return packet;
    }
}

/**
 * Server -> Client: Search results containing creature data
 */
export class SearchResultMessage {
    count: uint32 = 0;
    entries: number[] = [];
    names: string[] = [];
    subnames: string[] = [];
    minLevels: number[] = [];
    maxLevels: number[] = [];
    modelIds: number[] = [];
    modelId2s: number[] = [];
    modelId3s: number[] = [];
    modelId4s: number[] = [];
    types: number[] = [];
    ranks: number[] = [];
    scales: number[] = [];
    factions: number[] = [];
    unitClasses: number[] = [];
    healthMods: number[] = [];
    manaMods: number[] = [];
    armorMods: number[] = [];
    damageMods: number[] = [];
    baseAttackTimes: number[] = [];
    rangeAttackTimes: number[] = [];
    speedWalks: number[] = [];
    speedRuns: number[] = [];
    aiNames: string[] = [];
    unitFlags: number[] = [];
    unitFlags2: number[] = [];
    spellIds: number[][] = []; // Array of arrays - each creature can have multiple spells
    hasOutfit: boolean[] = []; // Whether creature uses outfit (vs creature_equip_template)
    outfitArmor: number[][] = []; // Array of arrays - 11 armor slots per creature
    outfitWeapons: number[][] = []; // Array of arrays - 3 weapon slots per creature

    constructor() {
        this.count = 0;
        this.entries = [];
        this.names = [];
        this.subnames = [];
        this.minLevels = [];
        this.maxLevels = [];
        this.modelIds = [];
        this.modelId2s = [];
        this.modelId3s = [];
        this.modelId4s = [];
        this.types = [];
        this.ranks = [];
        this.scales = [];
        this.factions = [];
        this.unitClasses = [];
        this.healthMods = [];
        this.manaMods = [];
        this.armorMods = [];
        this.damageMods = [];
        this.baseAttackTimes = [];
        this.rangeAttackTimes = [];
        this.speedWalks = [];
        this.speedRuns = [];
        this.aiNames = [];
        this.unitFlags = [];
        this.unitFlags2 = [];
        this.spellIds = [];
        this.hasOutfit = [];
        this.outfitArmor = [];
        this.outfitWeapons = [];
    }

    read(read: TSPacketRead): void {
        this.entries = [];
        this.names = [];
        this.subnames = [];
        this.minLevels = [];
        this.maxLevels = [];
        this.modelIds = [];
        this.modelId2s = [];
        this.modelId3s = [];
        this.modelId4s = [];
        this.types = [];
        this.ranks = [];
        this.scales = [];
        this.factions = [];
        this.unitClasses = [];
        this.healthMods = [];
        this.manaMods = [];
        this.armorMods = [];
        this.damageMods = [];
        this.baseAttackTimes = [];
        this.rangeAttackTimes = [];
        this.speedWalks = [];
        this.speedRuns = [];
        this.aiNames = [];
        this.unitFlags = [];
        this.unitFlags2 = [];
        this.spellIds = [];
        this.hasOutfit = [];
        this.outfitArmor = [];
        this.outfitWeapons = [];

        this.count = read.ReadUInt32();
        
        for (let i = 0; i < this.count; i++) {
            this.entries.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.names.push(read.ReadString());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.subnames.push(read.ReadString());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.minLevels.push(read.ReadUInt8());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.maxLevels.push(read.ReadUInt8());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.modelIds.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.modelId2s.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.modelId3s.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.modelId4s.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.types.push(read.ReadUInt8());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.ranks.push(read.ReadUInt8());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.scales.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.factions.push(read.ReadUInt16());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.unitClasses.push(read.ReadUInt8());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.healthMods.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.manaMods.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.armorMods.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.damageMods.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.baseAttackTimes.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.rangeAttackTimes.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.speedWalks.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.speedRuns.push(read.ReadFloat());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.aiNames.push(read.ReadString());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.unitFlags.push(read.ReadUInt32());
        }
        
        for (let i = 0; i < this.count; i++) {
            this.unitFlags2.push(read.ReadUInt32());
        }
        
        // Read spell counts and spell IDs for each creature
        for (let i = 0; i < this.count; i++) {
            const spellCount = read.ReadUInt8();
            const spells: number[] = [];
            for (let j = 0; j < spellCount; j++) {
                spells.push(read.ReadUInt32());
            }
            this.spellIds.push(spells);
        }
        
        // Read outfit flags for each creature
        for (let i = 0; i < this.count; i++) {
            this.hasOutfit.push(read.ReadUInt8() === 1);
        }
        
        // Read outfit armor slots for each creature (11 slots)
        for (let i = 0; i < this.count; i++) {
            const armor: number[] = [];
            for (let j = 0; j < 11; j++) {
                armor.push(read.ReadInt32()); // Can be negative (display IDs)
            }
            this.outfitArmor.push(armor);
        }
        
        // Read outfit weapon slots for each creature (3 slots)
        for (let i = 0; i < this.count; i++) {
            const weapons: number[] = [];
            for (let j = 0; j < 3; j++) {
                weapons.push(read.ReadInt32()); // Can be negative (display IDs)
            }
            this.outfitWeapons.push(weapons);
        }
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SEARCH_RESULT_ID, 4000);
        
        packet.WriteUInt32(this.count);
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.entries[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteString(this.names[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteString(this.subnames[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.minLevels[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.maxLevels[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.modelIds[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.modelId2s[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.modelId3s[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.modelId4s[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.types[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.ranks[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.scales[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt16(this.factions[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.unitClasses[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.healthMods[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.manaMods[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.armorMods[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.damageMods[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.baseAttackTimes[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.rangeAttackTimes[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.speedWalks[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteFloat(this.speedRuns[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteString(this.aiNames[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.unitFlags[i]);
        }
        
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt32(this.unitFlags2[i]);
        }
        
        // Write spell counts and spell IDs for each creature
        for (let i = 0; i < this.count; i++) {
            const spells = this.spellIds[i] || [];
            packet.WriteUInt8(spells.length);
            for (let j = 0; j < spells.length; j++) {
                packet.WriteUInt32(spells[j]);
            }
        }
        
        // Write outfit flags for each creature
        for (let i = 0; i < this.count; i++) {
            packet.WriteUInt8(this.hasOutfit[i] ? 1 : 0);
        }
        
        // Write outfit armor slots for each creature (11 slots)
        for (let i = 0; i < this.count; i++) {
            const armor = this.outfitArmor[i] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            for (let j = 0; j < 11; j++) {
                packet.WriteInt32(armor[j] || 0);
            }
        }
        
        // Write outfit weapon slots for each creature (3 slots)
        for (let i = 0; i < this.count; i++) {
            const weapons = this.outfitWeapons[i] || [0, 0, 0];
            for (let j = 0; j < 3; j++) {
                packet.WriteInt32(weapons[j] || 0);
            }
        }
        
        return packet;
    }
}

/**
 * Client -> Server: Request to spawn a creature
 */
export class SpawnRequestMessage {
    creatureEntry: number = 0;

    constructor(creatureEntry: number = 0) {
        this.creatureEntry = creatureEntry;
    }

    read(read: TSPacketRead): void {
        this.creatureEntry = read.ReadUInt32();
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SPAWN_REQUEST_ID, 0);
        packet.WriteUInt32(this.creatureEntry);
        return packet;
    }
}

/**
 * Server -> Client: Response to spawn request
 */
export class SpawnResponseMessage {
    success: uint8 = 0; // 0 = false, 1 = true
    message: string = "";

    constructor(success: boolean = false, message: string = "") {
        this.success = success ? 1 : 0;
        this.message = message;
    }

    read(read: TSPacketRead): void {
        this.success = read.ReadUInt8();
        this.message = read.ReadString();
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SPAWN_RESPONSE_ID, 0);
        packet.WriteUInt8(this.success);
        packet.WriteString(this.message);
        return packet;
    }

    isSuccess(): boolean {
        return this.success === 1;
    }
}

/**
 * Client -> Server: Request to prepare spawn at cursor with creature entry
 */
export class SpawnAtCursorRequestMessage {
    creatureEntry: number = 0;

    constructor(creatureEntry: number = 0) {
        this.creatureEntry = creatureEntry;
    }

    read(read: TSPacketRead): void {
        this.creatureEntry = read.ReadUInt32();
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SPAWN_AT_CURSOR_REQUEST_ID, 0);
        packet.WriteUInt32(this.creatureEntry);
        return packet;
    }
}

/**
 * Server -> Client: Send spawner spell ID to client
 */
export class SpawnerSpellIDMessage {
    spellID: number = 0;

    constructor(spellID: number = 0) {
        this.spellID = spellID;
    }

    read(read: TSPacketRead): void {
        this.spellID = read.ReadUInt32();
    }

    write(): TSPacketWrite {
        let packet = CreateCustomPacket(SPAWNER_SPELL_ID_MESSAGE_ID, 0);
        packet.WriteUInt32(this.spellID);
        return packet;
    }
}

