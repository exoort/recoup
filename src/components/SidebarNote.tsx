import { LockKeyhole, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n';

export function SidebarNote() {
  const { t } = useI18n();

  return (
    <div className="sidebar-note">
      <div className="sidebar-note-item">
        <span className="sidebar-note-icon">
          <LockKeyhole size={15} />
        </span>
        <div>
          <strong>{t('sidebar.privateTitle')}</strong>
          <p>{t('sidebar.privateBody')}</p>
        </div>
      </div>
      <div className="sidebar-note-item">
        <span className="sidebar-note-icon">
          <RefreshCw size={15} />
        </span>
        <div>
          <strong>{t('sidebar.freshTitle')}</strong>
          <p>{t('sidebar.freshBody')}</p>
        </div>
      </div>
    </div>
  );
}
