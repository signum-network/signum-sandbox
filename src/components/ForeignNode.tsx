import { useTranslation } from 'react-i18next'
import { Card, CardLabel } from '@/components/ui'
import { ConsoleButton } from '@/components/console/ConsoleButton'

/**
 * What the sandbox shows instead of itself when the node on its port is not
 * the mock chain. No way past it on purpose: a page that talks to a testnet or
 * mainnet node anyway is what flooded one in issue #9, and the sandbox keeps
 * passphrases in plain text. The only action is to ask the node again, for
 * after the user has started the right one.
 */
export function ForeignNode({
  nodeAddress,
  networkName,
  onRetry,
  retrying,
}: {
  nodeAddress: string
  networkName: string | null
  onRetry: () => void
  retrying: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="foreign-node-title"
        aria-describedby="foreign-node-description"
        className="w-full max-w-xl"
      >
        <div id="foreign-node-title">
          <CardLabel>{t('foreignNode.title')}</CardLabel>
        </div>
        <p id="foreign-node-description" className="mt-3 text-[14px] text-[var(--text)]">
          {t('foreignNode.description', { host: nodeAddress, network: networkName ?? '—' })}
        </p>
        <p className="mt-2 text-[13px] text-[var(--muted)]">{t('foreignNode.hint')}</p>
        <div className="mt-4">
          <ConsoleButton onClick={onRetry} disabled={retrying}>
            {t('foreignNode.retry')}
          </ConsoleButton>
        </div>
      </Card>
    </div>
  )
}
