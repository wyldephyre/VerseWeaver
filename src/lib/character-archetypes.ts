// Character archetypes/professions for Star Citizen
// These provide context for the local LLM during story creation

export const CHARACTER_ARCHETYPES = [
  { 
    id: 'bounty-hunter', 
    name: 'Bounty Hunter', 
    description: 'Track and capture wanted criminals for UEE or private contracts',
    activities: ['combat', 'tracking', 'investigation'],
    ships: ['Avenger Stalker', 'Cutlass Blue', 'Hawk']
  },
  { 
    id: 'cargo-hauler', 
    name: 'Cargo Hauler', 
    description: 'Transport goods between stations and planets for profit',
    activities: ['trading', 'logistics', 'navigation'],
    ships: ['Freelancer', 'Caterpillar', 'Hull series']
  },
  { 
    id: 'miner', 
    name: 'Miner', 
    description: 'Extract valuable minerals from asteroids and planets',
    activities: ['mining', 'refining', 'selling ore'],
    ships: ['Prospector', 'MOLE', 'Orion']
  },
  { 
    id: 'mercenary', 
    name: 'Mercenary', 
    description: 'Gun for hire. Take combat contracts, escort missions, and security work',
    activities: ['combat', 'security', 'escort'],
    ships: ['Cutlass Black', 'Vanguard', 'Redeemer']
  },
  { 
    id: 'smuggler', 
    name: 'Smuggler', 
    description: 'Move contraband under the radar',
    activities: ['smuggling', 'stealth', 'evasion'],
    ships: ['Cutlass Black', 'Freelancer MAX', 'Hull A']
  },
  { 
    id: 'explorer', 
    name: 'Explorer', 
    description: 'Chart unknown systems and discover new worlds',
    activities: ['exploration', 'scanning', 'discovery'],
    ships: ['315p', 'Terrapin', 'Carrack']
  },
  { 
    id: 'pirate', 
    name: 'Pirate', 
    description: 'Raids and illegal activities',
    activities: ['piracy', 'raiding', 'theft'],
    ships: ['Cutlass Black', 'Caterpillar', 'Corsair']
  },
  { 
    id: 'security', 
    name: 'Security', 
    description: 'Enforce law and order',
    activities: ['patrol', 'investigation', 'enforcement'],
    ships: ['Avenger Stalker', 'Hawk', 'F7C Hornet']
  },
  { 
    id: 'trader', 
    name: 'Trader', 
    description: 'Buy and sell goods for profit',
    activities: ['trading', 'negotiation', 'market analysis'],
    ships: ['Freelancer', 'Caterpillar', 'Merchantman']
  },
  { 
    id: 'researcher', 
    name: 'Researcher', 
    description: 'Scientific exploration and data collection',
    activities: ['research', 'data collection', 'analysis'],
    ships: ['315p', 'Reliant Sen', 'Carrack']
  },
] as const;

export type ArchetypeId = typeof CHARACTER_ARCHETYPES[number]['id'];

export function getArchetypeById(id: string) {
  return CHARACTER_ARCHETYPES.find(a => a.id === id);
}

export function getArchetypeByName(name: string) {
  return CHARACTER_ARCHETYPES.find(a => a.name.toLowerCase() === name.toLowerCase());
}

