export interface Note {
  id: string;
  title: string;
  content: string;
  authorId: string;
  isPublic: boolean;
  tags: string[];
  linkedNotes: string[];
  createdAt: string;
  updatedAt?: string;
}
