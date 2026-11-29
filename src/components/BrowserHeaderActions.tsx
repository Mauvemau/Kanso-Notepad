import { useLocalization } from '../i18n/Localization';
import githubMark from '../../assets/icons/github/mark-github.svg';
import downloadIcon from '../../assets/icons/material-symbols-rounded/file_download.svg';
import bugReportIcon from '../../assets/icons/material-symbols-rounded/bug_report.svg';
import { ToolbarIcon } from './ToolbarIcon';

const repositoryUrl = 'https://github.com/Mauvemau/Kanso-Notepad';

export function BrowserHeaderActions({ mobile = false }: { mobile?: boolean }) {
  const { t } = useLocalization();

  return (
    <div className="browser-header-actions">
      <a
        href={repositoryUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="header-github"
        aria-label={t('GitHub repository')}
        title={t('GitHub repository')}
      >
        <ToolbarIcon src={githubMark} />
      </a>
      <a
        href={`${repositoryUrl}/issues`}
        target="_blank"
        rel="noopener noreferrer"
        className="header-github"
        aria-label={t('Report an issue')}
        title={t('Report an issue')}
      >
        <ToolbarIcon src={bugReportIcon} />
      </a>
      {!mobile && (
        <a
          href={`${repositoryUrl}/releases/latest`}
          target="_blank"
          rel="noopener noreferrer"
          className="header-download"
          aria-label={t('Download desktop app')}
          title={t('Download desktop app')}
        >
          <ToolbarIcon src={downloadIcon} />
          <span className="header-download-label">
            <strong>{t('Download')}</strong>
            <small>{t('Desktop app')}</small>
          </span>
        </a>
      )}
    </div>
  );
}
