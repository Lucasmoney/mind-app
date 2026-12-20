import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ArrowUp, Trash2 } from 'lucide-react-native';
import { formatTimestamp, type AiFailure, type AiMessage, type Transcript } from '@mind/core';
import { colors, radius } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { aiChat, type AiVideoContext } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { uid } from '@/lib/format';

const SUGGESTIONS = [
  'Qual é a ideia principal do autor?',
  'Explique melhor esse conceito.',
  'Quais foram os três argumentos mais importantes?',
  'Em que momento do vídeo isso foi explicado?',
];

const METADATA_SUGGESTIONS = [
  'Qual é o tema central anunciado no título?',
  'O que a descrição pública promete explicar?',
  'Quais conceitos aparecem nos metadados?',
];

interface Props {
  videoId: string;
  categoryId?: string;
  transcript: Transcript | null;
  video?: AiVideoContext;
}

export function ChatPanel({ videoId, categoryId, transcript, video }: Props) {
  const conversations = useLibraryStore((state) => state.conversations);
  const appendMessage = useLibraryStore((state) => state.appendMessage);
  const clearConversation = useLibraryStore((state) => state.clearConversation);
  const addNote = useLibraryStore((state) => state.addNote);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);

  const conversation = useMemo(
    () => conversations.find((item) => item.videoId === videoId),
    [conversations, videoId],
  );
  const messages = conversation?.messages ?? [];

  const send = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setInput('');
    const userMessage: AiMessage = {
      id: uid('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    const conversationId = appendMessage({ conversationId: conversation?.id, videoId, message: userMessage });
    const history = messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({ role: message.role === 'assistant' ? ('assistant' as const) : ('user' as const), content: message.content }));
    const outcome = await aiChat(transcript, trimmed, history, videoId, video);
    setLoading(false);
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    appendMessage({
      conversationId,
      videoId,
      message: {
        id: uid('msg'),
        role: 'assistant',
        content: outcome.value.answer,
        createdAt: new Date().toISOString(),
        references: outcome.value.references,
      },
    });
  };

  const saveReplyAsNote = (content: string) => {
    const note = addNote({
      videoId,
      title: `Chat: ${video?.title ?? videoId}`,
      body: content,
      tags: ['chat', 'mind-ai'],
    });
    const reward = award({
      activity: 'note',
      contentId: note.id,
      ...(categoryId ? { categoryId } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Anotação salva: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Resposta salva como anotação.');
    }
  };

  const suggestions = transcript ? SUGGESTIONS : METADATA_SUGGESTIONS;

  return (
    <View style={{ gap: 16 }}>
      {messages.length === 0 ? (
        <View style={{ gap: 10 }}>
          <Text variant="small" color={colors.textMuted}>
            {transcript
              ? 'Pergunte sobre este vídeo. As respostas citam a transcrição e, quando possível, o minuto.'
              : 'Sem transcrição, o chat responde apenas com base no título e na descrição públicos.'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion}
                onPress={() => void send(suggestion)}
                style={({ pressed }) => [
                  {
                    borderWidth: 1,
                    borderColor: colors.line,
                    borderRadius: radius.pill,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text variant="caption" color={colors.textSecondary}>{suggestion}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ gap: 12 }}>
        {messages.map((message) => (
          <View
            key={message.id}
            style={{
              alignSelf: message.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '92%',
              backgroundColor: message.role === 'user' ? colors.elevated : colors.surface,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.lg,
              padding: 12,
              gap: 8,
            }}
          >
            <Text variant="caption" color={colors.textMuted}>
              {message.role === 'user' ? 'Você' : 'Mind AI'}
            </Text>
            <Text variant="small">{message.content}</Text>
            {message.references && message.references.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {message.references.map((reference) => (
                  <View
                    key={`${reference.seconds}-${reference.label}`}
                    style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}
                  >
                    <Text variant="caption" color={colors.textMuted}>
                      {formatTimestamp(reference.seconds)} · {reference.label}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {message.role === 'assistant' ? (
              <Pressable onPress={() => saveReplyAsNote(message.content)} style={{ alignSelf: 'flex-start' }}>
                <Text variant="caption" color={colors.textMuted}>Salvar como anotação</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {loading ? (
          <Text variant="caption" color={colors.textMuted}>Pensando…</Text>
        ) : null}
      </View>

      {error ? <AiErrorNotice error={error} /> : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Field
          value={input}
          onChangeText={setInput}
          placeholder="Pergunte qualquer coisa sobre este vídeo..."
          containerStyle={{ flex: 1 }}
          onSubmitEditing={() => void send(input)}
          returnKeyType="send"
          multiline
          maxLength={600}
        />
        <IconButton
          accessibilityLabel="Enviar pergunta"
          icon={<ArrowUp size={17} color={colors.black} strokeWidth={2} />}
          onPress={() => void send(input)}
          disabled={!input.trim() || loading}
          style={{ backgroundColor: colors.text, opacity: !input.trim() || loading ? 0.4 : 1 }}
        />
      </View>

      {messages.length > 0 && conversation ? (
        <Pressable
          onPress={() => clearConversation(conversation.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}
          accessibilityRole="button"
        >
          <Trash2 size={13} color={colors.textMuted} strokeWidth={1.5} />
          <Text variant="caption" color={colors.textMuted}>Limpar conversa</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
