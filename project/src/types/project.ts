export interface Project {
  id: string;
  title: string;
  category: 'ai' | 'quantum' | 'fullstack' | 'personal';
  position: [number, number, number];
  description: string;
  technologies?: string[];
  demoUrl?: string;
  githubUrl?: string;
  size: 'small' | 'medium' | 'large';
  connections?: string[];
  email?: string;
  linkedinUrl?: string;
  paperUrl?: string;    // published paper, shown as the main action on research entries
  links?: { label: string; url: string }[]; // profile links (LinkedIn, ORCID, publishers)
  tagline?: string;     // one line for hover previews and panel headers
  featured?: boolean;   // strongest work renders as a larger neuron
}

export interface AppState {
  selectedProject: Project | null;
  setSelectedProject: (project: Project | null) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  activeFilters: string[];
  setActiveFilters: (filters: string[]) => void;
}