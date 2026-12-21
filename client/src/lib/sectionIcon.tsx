import {
  Blocks,
  BookOpen,
  Bot,
  Brain,
  Cpu,
  Database,
  FileText,
  FolderKanban,
  Network,
  Sparkles,
} from 'lucide-react';

export function SectionIcon({
  icon,
  className = 'h-4 w-4',
}: {
  icon: string;
  className?: string;
}) {
  switch (icon) {
    case 'brain':
      return <Brain className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'blocks':
      return <Blocks className={className} />;
    case 'bot':
      return <Bot className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'file-text':
      return <FileText className={className} />;
    case 'folder-kanban':
      return <FolderKanban className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}
