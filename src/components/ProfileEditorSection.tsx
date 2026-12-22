import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ProfileEditorSectionProps {
  title: string;
  description?: string | undefined;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
  contentClassName?: string | undefined;
}

/** Shared, presentation-only section shell for every Edit Profile surface. */
export function ProfileEditorSection({
  title,
  description,
  icon,
  action,
  children,
  className,
  contentClassName,
}: ProfileEditorSectionProps) {
  return (
    <section className={cn('profile-editor-section', className)}>
      <div className="profile-editor-section-header">
        <div className="profile-editor-section-heading">
          {icon ? <div className="profile-editor-section-icon">{icon}</div> : null}
          <div className="min-w-0">
            <h3 className="profile-editor-section-title">{title}</h3>
            {description ? <p className="profile-editor-section-description">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn('profile-editor-section-content', contentClassName)}>{children}</div>
    </section>
  );
}
