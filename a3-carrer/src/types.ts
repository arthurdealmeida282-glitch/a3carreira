export interface Save {
  id: string;
  name: string;
  club: string;
  activeSeason: string;
  budget: number;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Player {
  id: string;
  saveId: string;
  name: string;
  age: number;
  position: string;
  overall: number;
  potential: number;
  salary: number;
  marketValue: number;
  nationality: string;
  preferredFoot: 'Right' | 'Left' | 'Both';
  isPromoted: boolean;
  isCaptain: boolean;
  createdAt: string;
}

export interface EvolutionLog {
  id: string;
  saveId: string;
  playerId: string;
  date: string;
  overall: number;
  potential: number;
}

export interface Transfer {
  id: string;
  saveId: string;
  playerName: string;
  type: 'In' | 'Out' | 'Loan';
  fromClub: string;
  toClub: string;
  value: number;
  date: string;
}

export interface Season {
  id: string;
  saveId: string;
  year: string;
  league: string;
  position: number;
  trophies: string[];
  topScorer: string;
  bestPlayer: string;
  stats: {
    matches: number;
    goals: number;
    assists: number;
    cleanSheets: number;
  };
}

export interface Objective {
  id: string;
  type: 'Short' | 'Medium' | 'Long';
  title: string;
  description: string;
}
