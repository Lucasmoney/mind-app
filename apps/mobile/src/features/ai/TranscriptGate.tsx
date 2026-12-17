import { View } from 'react-native';
import { FileWarning, Upload } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';

interface TranscriptGateProps {
  onImport: () => void;
  importing: boolean;
}

export function TranscriptGate({ onImport, importing }: TranscriptGateProps) {
  return (
    <View style={{ marginTop: 24 }}>
      <Notice
        title="Sem transcrição para este vídeo"
        body="O Mind AI só resume o que está na transcrição. Não vamos inventar um resumo. Importe um arquivo SRT/VTT (a fonte oficial de legendas exige autorização do dono do vídeo)."
        icon={<FileWarning size={16} color={colors.textMuted} strokeWidth={1.5} />}
        action={
          <Button
            label={importing ? 'Importando…' : 'Importar SRT/VTT'}
            size="sm"
            variant="secondary"
            disabled={importing}
            icon={<Upload size={13} color={colors.text} strokeWidth={1.5} />}
            onPress={onImport}
          />
        }
      />
    </View>
  );
}
