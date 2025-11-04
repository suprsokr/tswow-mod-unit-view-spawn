import { std } from "wow/wotlk";

// Create custom spell for ground-targeted creature spawning
const SPAWNER_SPELL = std.Spells
    .create('unit-move-spawn-view', 'spawner-spell', 2120) // Flamestrike base
    .Name.enGB.set('Spawn Creature at Cursor')
    .Description.enGB.set('Click to spawn the selected creature at target location')
    .Attributes.CASTABLE_WHILE_MOUNTED.set(true)
    .CastTime.set(0) // Instant cast
    .Range.modRefCopy(range => {
        range.HostileMax.set(100)
            .FriendMax.set(100)
            .HostileMin.set(0)
            .FriendMin.set(0)
    })
    .Effects.clearAll()
    .Effects.addMod(effect => {
        effect.Type.DUMMY.set()
            .ImplicitTargetA.DEST_DEST.set() // Ground targeting
    })
    .Tags.addUnique('unit-move-spawn-view', 'spawner-spell-tag');