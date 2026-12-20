import { useState } from 'react';
import { View } from 'react-native';
import { ClipboardPaste, FileWarning, Sparkles, Upload } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Text } from '@/components/ui/Text';

interface TranscriptGateProps {
  onImport: () => void;
  importing: boolean;
  onPaste?: (raw: string) => Promise<boolean> | boolean;
  onUseMetadata?: () => void;
}

export function TranscriptGate({
  onImport,
  importing,
  onPaste,
  onUseMetadata,
}: TranscriptGateProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [saving, setSaving] = useState(false);

  const submitPaste = async () => {
    if (!onPaste || !pastedText.trim()) return;
    setSaving(true);
    const ok = await onPaste(pastedText);
    setSaving(false);
    if (ok) {
      setPastedText('');
      setPasteOpen(false);
    }
  };

  return (
    <View style={{ marginTop: 12, gap: 12 }}>
      <Notice
        title="Sem transcrição completa"
        body="Para análise completa do conteúdo falado, importe um arquivo SRT/VTT ou cole a transcrição. Sem transcrição, o Mind AI pode analisar apenas título e descrição públicos."
        icon={<FileWarning size={16} color={colors.textMuted} strokeWidth={1.5} />}
        action={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <Button
              label={importing ? 'Importando…' : 'Importar SRT/VTT'}
              size="sm"
              variant="secondary"
              disabled={importing}
              icon={<Upload size={13} color={colors.text} strokeWidth={1.5} />}
              onPress={onImport}
            />
            {onPaste ? (
              <Button
                label="Colar transcrição"
                size="sm"
                variant="secondary"
                icon={<ClipboardPaste size={13} color={colors.text} strokeWidth={1.5} />}
                onPress={() => setPasteOpen(true)}
              />
            ) : null}
            {onUseMetadata ? (
              <Button
                label="Análise limitada (título e descrição)"
                size="sm"
                variant="ghost"
                icon={<Sparkles size={13} color={colors.textMuted} strokeWidth={1.5} />}
                onPress={onUseMetadata}
              />
            ) : null}
          </View>
        }
      />

      {onPaste ? (
        <Sheet
          visible={pasteOpen}
          onClose={() => setPasteOpen(false)}
          title="Colar transcrição"
        >
          <View style={{ gap: 12, paddingBottom: 16 }}>
            <Text variant="caption" color={colors.textMuted}>
              Cole texto simples, transcrição com minutos (ex.: 01:20) ou conteúdo completo de um arquivo SRT/VTT.
            </Text>
            <Field
              value={pastedText}
              onChangeText={setPastedText}
              placeholder="Cole aqui a transcrição do vídeo..."
              multiline
              style={{ minHeight: 180 }}
            />
            <Button
              label={saving ? 'Salvando…' : 'Usar transcrição fornecida'}
              disabled={!pastedText.trim() || saving}
              onPress={() => void submitPaste()}
            />
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}
