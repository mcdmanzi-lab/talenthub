export const UPGRADES = [
  {
    id: 'damage',
    name: 'HIGH-IMPACT ROUNDS',
    desc: '+25% Weapon Damage',
    apply(player, weapon) {
      weapon.damage = Math.round(weapon.damage * 1.25);
    }
  },
  {
    id: 'speed',
    name: 'LIGHTWEIGHT RIG',
    desc: '+15% Movement Speed',
    apply(player) {
      player.walkSpeed *= 1.15;
    }
  },
  {
    id: 'health',
    name: 'ARMOR PLATING',
    desc: '+30 Max Health & Heal',
    apply(player) {
      player.maxHealth += 30;
      player.heal(50);
    }
  },
  {
    id: 'reload',
    name: 'TACTICAL MAG WELL',
    desc: '25% Faster Reload',
    apply(player, weapon) {
      weapon.reloadDuration = Math.max(0.45, weapon.reloadDuration * 0.75);
    }
  },
  {
    id: 'magazine',
    name: 'EXTENDED MAGAZINE',
    desc: '+8 Magazine Capacity',
    apply(player, weapon) {
      weapon.maxAmmo += 8;
      weapon.ammo = weapon.maxAmmo;
    }
  }
];

export function pickRandomUpgrades(count = 3) {
  const pool = [...UPGRADES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
