// eslint-disable-next-line no-control-regex
const OSC_133_DONE_REGEX = /\x1b\]133;D(?:;(-?\d+))?(?:\x07|\x1b\\)/g;

/**
 * Extracts exit codes from OSC 133;D;<exitCode> shell integration sequences in PTY output.
 */
export function extractOsc133ExitCodes(chunk: string): number[] {
  if (!chunk.includes('\x1b]133;D')) return [];
  const codes: number[] = [];
  OSC_133_DONE_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = OSC_133_DONE_REGEX.exec(chunk)) !== null) {
    const code = match[1] !== undefined ? Number(match[1]) : 0;
    if (Number.isFinite(code)) {
      codes.push(code);
    }
  }
  return codes;
}

export function getShellIntegrationSnippet(shellId: string): {
  title: string;
  snippet: string;
} {
  switch (shellId) {
    case 'pwsh':
    case 'powershell':
      return {
        title: 'PowerShell ($PROFILE)',
        snippet: `function global:prompt { $ok = $?; $code = if ($ok) { 0 } elseif ($LASTEXITCODE) { $LASTEXITCODE } else { 1 }; Write-Host -NoNewline ("\`e]133;D;$code\`a"); "PS $($executionContext.SessionState.Path.CurrentLocation)> " }`,
      };
    case 'zsh':
      return {
        title: 'Zsh (~/.zshrc)',
        snippet: `precmd() { printf '\\e]133;D;%d\\a' "$?"; }`,
      };
    case 'fish':
      return {
        title: 'Fish (~/.config/fish/config.fish)',
        snippet: `function __yot_osc133 --on-event fish_postexec; printf '\\e]133;D;%d\\a' $status; end`,
      };
    default:
      return {
        title: 'Bash (~/.bashrc)',
        snippet: `PROMPT_COMMAND='printf "\\e]133;D;%d\\a" "$?"'`,
      };
  }
}
