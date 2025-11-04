import { 
    SearchRequestMessage, 
    SearchResultMessage, 
    SpawnRequestMessage, 
    SpawnResponseMessage,
    SpawnAtCursorRequestMessage,
    SpawnerSpellIDMessage,
    SEARCH_REQUEST_ID,
    SEARCH_RESULT_ID,
    SPAWN_REQUEST_ID,
    SPAWN_RESPONSE_ID,
    SPAWN_AT_CURSOR_REQUEST_ID,
    SPAWNER_SPELL_ID_MESSAGE_ID
} from "../shared/Messages";

const DEFAULT_CREATURE_ENTRY = 721; // Rabbit - used for initial cache

// Pending spawn storage: Maps player GUID to creature entry
// Used to track what creature should be spawned when the player casts the spawner spell
const pendingSpawns = new Map<string, number>();

/**
 * Main entry point for livescripts
 */
export function Main(events: TSEvents) {
    // Send creature cache and spell ID on login (GM only)
    HandlePlayerLogin(events);
    
    // Handle search requests
    HandleSearchCreatures(events);
    
    // Handle spawn requests
    HandleSpawnCreature(events);
    
    // Handle spawn at cursor requests
    HandleSpawnAtCursorRequest(events);
    
    // Handle spawner spell cast
    HandleSpawnerSpellCast(events);
}

/**
 * Send initial creature cache packet and spawner spell ID on login
 * Only for GM accounts
 */
function HandlePlayerLogin(events: TSEvents) {
    events.Player.OnLogin((player, first) => {
        // Only send cache to GMs (rank > 0)
        if (player.GetGMRank() <= 0) {
            return;
        }

        // Send default creature cache so model can display immediately
        player.SendCreatureQueryPacket(DEFAULT_CREATURE_ENTRY);
        
        // Send spawner spell ID to client using UTAG system
        const spawnerSpellID = UTAG('unit-move-spawn-view', 'spawner-spell-tag');
        const spellIDMessage = new SpawnerSpellIDMessage(spawnerSpellID);
        spellIDMessage.write().SendToPlayer(player);
    });
}

/**
 * Handle search requests from client
 */
function HandleSearchCreatures(events: TSEvents) {
    events.CustomPacket.OnReceive(SEARCH_REQUEST_ID, (opcode, packet, player) => {
        // GM check (rank > 0)
        if (player.GetGMRank() <= 0) {
            player.SendBroadcastMessage("Unit Spawner requires GM privileges");
            return;
        }

        let request = new SearchRequestMessage();
        request.read(packet);

        let searchTerm = request.nameFilter.toLowerCase();

        // Validate search term length
        if (searchTerm.length < 2) {
            player.SendBroadcastMessage("Search term must be at least 2 characters");
            
            // Send empty result
            let emptyResponse = new SearchResultMessage();
            emptyResponse.count = 0;
            emptyResponse.write().SendToPlayer(player);
            return;
        }

        // Build SQL query with filters - get comprehensive creature data
        let query = `SELECT entry, name, subname, minlevel, maxlevel, modelid1, type, rank, scale,
                     faction, unit_class, HealthModifier, ManaModifier, ArmorModifier, DamageModifier,
                     BaseAttackTime, RangeAttackTime, speed_walk, speed_run, AIName, unit_flags, unit_flags2,
                     modelid2, modelid3, modelid4
                     FROM creature_template 
                     WHERE LOWER(name) LIKE '%${searchTerm}%'`;

        // Add level filter if specified
        if (request.minLevel > 0) {
            query += ` AND maxlevel >= ${request.minLevel}`;
        }
        if (request.maxLevel > 0) {
            query += ` AND minlevel <= ${request.maxLevel}`;
        }

        // Add creature type filter if specified
        if (request.creatureType >= 0) {
            query += ` AND type = ${request.creatureType}`;
        }

        // Limit results for performance
        query += ` LIMIT 50`;

        // Execute query
        let result = QueryWorld(query);
        let entries: number[] = [];
        let names: string[] = [];
        let subnames: string[] = [];
        let minLevels: number[] = [];
        let maxLevels: number[] = [];
        let modelIds: number[] = [];
        let types: number[] = [];
        let ranks: number[] = [];
        let scales: number[] = [];
        let factions: number[] = [];
        let unitClasses: number[] = [];
        let healthMods: number[] = [];
        let manaMods: number[] = [];
        let armorMods: number[] = [];
        let damageMods: number[] = [];
        let baseAttackTimes: number[] = [];
        let rangeAttackTimes: number[] = [];
        let speedWalks: number[] = [];
        let speedRuns: number[] = [];
        let aiNames: string[] = [];
        let unitFlags: number[] = [];
        let unitFlags2: number[] = [];
        let spellIds: number[][] = [];
        let hasOutfitFlags: boolean[] = [];
        let outfitArmorSlots: number[][] = [];
        let outfitWeaponSlots: number[][] = [];
        let modelId2s: number[] = [];
        let modelId3s: number[] = [];
        let modelId4s: number[] = [];

        while (result.GetRow()) {
            entries.push(result.GetUInt32(0));
            names.push(result.GetString(1));
            subnames.push(result.GetString(2));
            minLevels.push(result.GetUInt8(3));
            maxLevels.push(result.GetUInt8(4));
            modelIds.push(result.GetUInt32(5));
            types.push(result.GetUInt8(6));
            ranks.push(result.GetUInt8(7));
            scales.push(result.GetFloat(8));
            factions.push(result.GetUInt16(9));
            unitClasses.push(result.GetUInt8(10));
            healthMods.push(result.GetFloat(11));
            manaMods.push(result.GetFloat(12));
            armorMods.push(result.GetFloat(13));
            damageMods.push(result.GetFloat(14));
            baseAttackTimes.push(result.GetUInt32(15));
            rangeAttackTimes.push(result.GetUInt32(16));
            speedWalks.push(result.GetFloat(17));
            speedRuns.push(result.GetFloat(18));
            aiNames.push(result.GetString(19));
            unitFlags.push(result.GetUInt32(20));
            unitFlags2.push(result.GetUInt32(21));
            modelId2s.push(result.GetUInt32(22));
            modelId3s.push(result.GetUInt32(23));
            modelId4s.push(result.GetUInt32(24));
        }

        if (entries.length === 0) {
            player.SendBroadcastMessage(`No creatures found matching "${request.nameFilter}"`);
            
            let emptyResponse = new SearchResultMessage();
            emptyResponse.count = 0;
            emptyResponse.write().SendToPlayer(player);
            return;
        }

        // Query creature spells from creature_template_spell table
        for (let entry of entries) {
            let spellQuery = `SELECT Spell FROM creature_template_spell WHERE CreatureID = ${entry} ORDER BY \`Index\``;
            let spellResult = QueryWorld(spellQuery);
            let creatureSpells: number[] = [];
            
            while (spellResult.GetRow()) {
                const spellId = spellResult.GetUInt32(0);
                if (spellId > 0) {
                    creatureSpells.push(spellId);
                }
            }
            
            spellIds.push(creatureSpells);
        }

        // Query creature outfits from creature_template_outfits table
        const FAKE_MODEL_THRESHOLD = 2147483647; // 0x7FFFFFFF
        for (let i = 0; i < entries.length; i++) {
            const modelid1 = modelIds[i];
            const modelid2 = modelId2s[i];
            const modelid3 = modelId3s[i];
            const modelid4 = modelId4s[i];
            
            // Check if any modelid is a "fake" outfit reference
            let outfitId = 0;
            if (modelid1 > FAKE_MODEL_THRESHOLD) outfitId = modelid1;
            else if (modelid2 > FAKE_MODEL_THRESHOLD) outfitId = modelid2;
            else if (modelid3 > FAKE_MODEL_THRESHOLD) outfitId = modelid3;
            else if (modelid4 > FAKE_MODEL_THRESHOLD) outfitId = modelid4;
            
            if (outfitId > 0) {
                // Creature has outfit - query outfit data
                let outfitQuery = `SELECT head, shoulders, body, chest, waist, legs, feet, wrists, hands, back, tabard,
                                   mainhand, offhand, ranged
                                   FROM creature_template_outfits 
                                   WHERE entry = ${outfitId} LIMIT 1`;
                let outfitResult = QueryWorld(outfitQuery);
                
                if (outfitResult.GetRow()) {
                    hasOutfitFlags.push(true);
                    
                    // Read 11 armor slots
                    const armor: number[] = [];
                    for (let j = 0; j < 11; j++) {
                        armor.push(outfitResult.GetInt32(j));
                    }
                    outfitArmorSlots.push(armor);
                    
                    // Read 3 weapon slots
                    const weapons: number[] = [];
                    weapons.push(outfitResult.GetInt32(11)); // mainhand
                    weapons.push(outfitResult.GetInt32(12)); // offhand
                    weapons.push(outfitResult.GetInt32(13)); // ranged
                    outfitWeaponSlots.push(weapons);
                } else {
                    // Outfit ID exists but no data found
                    hasOutfitFlags.push(false);
                    outfitArmorSlots.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
                    outfitWeaponSlots.push([0, 0, 0]);
                }
            } else {
                // No outfit - use empty data
                hasOutfitFlags.push(false);
                outfitArmorSlots.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
                outfitWeaponSlots.push([0, 0, 0]);
            }
        }

        // CRITICAL: Send creature cache packets so DressUpModel can display them
        for (let entry of entries) {
            player.SendCreatureQueryPacket(entry);
        }

        // CRITICAL: Send item cache packets so GetItemInfo can retrieve item names
        // Only send for positive item IDs (negative values are display IDs)
        for (let i = 0; i < outfitArmorSlots.length; i++) {
            const armor = outfitArmorSlots[i];
            const weapons = outfitWeaponSlots[i];
            
            // Send packets for armor items (positive values only)
            for (let itemId of armor) {
                if (itemId > 0) {
                    player.SendItemQueryPacket(itemId);
                }
            }
            
            // Send packets for weapon items (positive values only)
            for (let itemId of weapons) {
                if (itemId > 0) {
                    player.SendItemQueryPacket(itemId);
                }
            }
        }

        // Build and send response
        let response = new SearchResultMessage();
        response.count = entries.length;
        response.entries = entries;
        response.names = names;
        response.subnames = subnames;
        response.minLevels = minLevels;
        response.maxLevels = maxLevels;
        response.modelIds = modelIds;
        response.modelId2s = modelId2s;
        response.modelId3s = modelId3s;
        response.modelId4s = modelId4s;
        response.types = types;
        response.ranks = ranks;
        response.scales = scales;
        response.factions = factions;
        response.unitClasses = unitClasses;
        response.healthMods = healthMods;
        response.manaMods = manaMods;
        response.armorMods = armorMods;
        response.damageMods = damageMods;
        response.baseAttackTimes = baseAttackTimes;
        response.rangeAttackTimes = rangeAttackTimes;
        response.speedWalks = speedWalks;
        response.speedRuns = speedRuns;
        response.aiNames = aiNames;
        response.unitFlags = unitFlags;
        response.unitFlags2 = unitFlags2;
        response.spellIds = spellIds;
        response.hasOutfit = hasOutfitFlags;
        response.outfitArmor = outfitArmorSlots;
        response.outfitWeapons = outfitWeaponSlots;

        response.write().SendToPlayer(player);
    });
}

/**
 * Handle spawn requests from client
 */
function HandleSpawnCreature(events: TSEvents) {
    events.CustomPacket.OnReceive(SPAWN_REQUEST_ID, (opcode, packet, player) => {
        // GM check (rank > 0)
        if (player.GetGMRank() <= 0) {
            let response = new SpawnResponseMessage(false, "Unit Spawner requires GM privileges");
            response.write().SendToPlayer(player);
            return;
        }

        let request = new SpawnRequestMessage();
        request.read(packet);

        // Verify the entry exists
        let template = GetCreatureTemplate(request.creatureEntry);
        if (!template) {
            let response = new SpawnResponseMessage(false, `Creature ${request.creatureEntry} does not exist`);
            response.write().SendToPlayer(player);
            return;
        }

        // Get player position
        let x = player.GetX();
        let y = player.GetY();
        let z = player.GetZ();
        let o = player.GetO();

        // Spawn creature slightly in front of player
        let spawnX = x + (2.0 * Math.cos(o));
        let spawnY = y + (2.0 * Math.sin(o));

        // Spawn the creature
        let creature = player.GetMap().SpawnCreature(request.creatureEntry, spawnX, spawnY, z, o);

        if (creature) {
            let name = template.GetName();
            let response = new SpawnResponseMessage(true, `Spawned: ${name} (Entry: ${request.creatureEntry})`);
            response.write().SendToPlayer(player);
        } else {
            let response = new SpawnResponseMessage(false, `Failed to spawn creature ${request.creatureEntry}`);
            response.write().SendToPlayer(player);
        }
    });
}

/**
 * Handle spawn at cursor request from client
 * Stores the creature entry in pending spawns until the player casts the spawner spell
 */
function HandleSpawnAtCursorRequest(events: TSEvents) {
    events.CustomPacket.OnReceive(SPAWN_AT_CURSOR_REQUEST_ID, (opcode, packet, player) => {
        // GM check (rank > 0)
        if (player.GetGMRank() <= 0) {
            player.SendBroadcastMessage("Unit Spawner requires GM privileges");
            return;
        }

        let request = new SpawnAtCursorRequestMessage();
        request.read(packet);

        const playerGUID = player.GetGUIDLow().toString();

        // Store creature entry in pending spawns
        pendingSpawns.set(playerGUID, request.creatureEntry);
        
        // Teach the player the spawner spell if they don't know it
        const spawnerSpellID = UTAG('unit-move-spawn-view', 'spawner-spell-tag');
        if (!player.HasSpell(spawnerSpellID)) {
            player.LearnSpell(spawnerSpellID);
        }
        
        player.SendBroadcastMessage("Cast 'Spawn Creature at Cursor' to select spawn location");
    });
}

/**
 * Handle spawner spell cast event
 * When player casts the spawner spell, spawn the creature at the target location
 */
function HandleSpawnerSpellCast(events: TSEvents) {
    const spawnerSpellID = UTAG('unit-move-spawn-view', 'spawner-spell-tag');
    
    events.Spell.OnCast(spawnerSpellID, (spell) => {
        const caster = spell.GetCaster();
        if (!caster) {
            return;
        }

        const player = caster.ToPlayer();
        if (!player || player.IsNull()) {
            return;
        }

        // GM check
        if (player.GetGMRank() <= 0) {
            player.SendBroadcastMessage("Unit Spawner requires GM privileges");
            return;
        }

        // Get pending spawn entry
        const playerGUID = player.GetGUIDLow().toString();
        const creatureEntry = pendingSpawns.get(playerGUID);
        
        if (!creatureEntry || creatureEntry === 0) {
            player.SendBroadcastMessage("No creature selected for spawning");
            return;
        }

        // Get target destination
        const dest = spell.GetTargetDest();
        if (!dest) {
            player.SendBroadcastMessage("Invalid target location");
            return;
        }

        // Verify the entry exists
        const template = GetCreatureTemplate(creatureEntry);
        if (!template) {
            player.SendBroadcastMessage(`Creature ${creatureEntry} does not exist`);
            pendingSpawns.delete(playerGUID);
            return;
        }

        // Spawn the creature at target location
        const creature = player.GetMap().SpawnCreature(
            creatureEntry,
            dest.x,
            dest.y,
            dest.z,
            player.GetO()
        );

        if (creature) {
            const name = template.GetName();
            player.SendBroadcastMessage(`Spawned: ${name} (Entry: ${creatureEntry})`);
        } else {
            player.SendBroadcastMessage(`Failed to spawn creature ${creatureEntry}`);
        }

        // Don't clear pending spawn - allows player to cast spell repeatedly for same creature
    });
}
