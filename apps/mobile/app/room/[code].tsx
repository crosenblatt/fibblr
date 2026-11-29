import { useMutation, useQuery } from "convex/react";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../../../convex/_generated/api";
import { webAppUrl } from "../../src/config";
import { colors } from "../../src/theme";

export default function RoomScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === "string" ? params.code : "";
  const room = useQuery(api.rooms.getRoom, code ? { code } : "skip");
  const currentUser = useQuery(api.users.current);
  const joinRoom = useMutation(api.rooms.joinRoom);
  const deleteRoom = useMutation(api.rooms.deleteRoom);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!code || room === null) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Room not found</Text>
        <Text style={styles.body}>
          The invite is invalid or the room creator deleted it.
        </Text>
        <Pressable onPress={() => router.replace("/")} style={styles.primaryButton}>
          <Text style={styles.primaryButtonLabel}>Back to rooms</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (room === undefined) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
      </SafeAreaView>
    );
  }

  const playerName = name || currentUser?.name || "";
  const isMember = room.you !== null;
  const roomUrl = `${webAppUrl}/room/${room.code}`;

  async function onJoin() {
    if (!playerName.trim()) return;
    setPending(true);
    setError(null);
    try {
      await joinRoom({ code, name: playerName });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not join room.");
    } finally {
      setPending(false);
    }
  }

  function onDelete() {
    Alert.alert(
      "Delete room?",
      "This permanently deletes the game and chat for both players.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setPending(true);
            void deleteRoom({ code })
              .then(() => router.replace("/"))
              .catch((cause) => {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : "Could not delete room.",
                );
                setPending(false);
              });
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statusRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>{room.status}</Text>
          </View>
          <Text style={styles.meta}>
            {room.isOwner ? "Created by you" : isMember ? "Joined" : "Invite"}
          </Text>
        </View>

        <Text style={styles.title}>
          {room.players.length > 1
            ? room.players.map((player) => player.name).join(" vs ")
            : "Waiting for opponent"}
        </Text>
        <Text style={styles.body}>
          This room is persistent and remains available on mobile and web until
          its creator deletes it.
        </Text>

        <View style={styles.playerList}>
          {room.players.map((player) => (
            <View key={player.guestId} style={styles.playerCard}>
              <Text style={styles.playerName}>
                {player.name}
                {player.isYou ? " (you)" : ""}
              </Text>
              <Text style={styles.meta}>
                Score {player.score} · {player.rackCount} tiles
              </Text>
            </View>
          ))}
        </View>

        {room.status === "lobby" && !isMember ? (
          <View style={styles.panel}>
            <Text style={styles.label}>Player name</Text>
            <TextInput
              maxLength={24}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#7f8a84"
              style={styles.input}
              value={playerName}
            />
            <Pressable
              disabled={pending || !playerName.trim()}
              onPress={() => void onJoin()}
              style={[styles.primaryButton, pending && styles.disabled]}
            >
              {pending ? (
                <ActivityIndicator color={colors.accentText} />
              ) : (
                <Text style={styles.primaryButtonLabel}>Join room</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() =>
              void Share.share({
                title: "Join my Fibblr room",
                message: roomUrl,
                url: roomUrl,
              })
            }
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonLabel}>Share invite</Text>
          </Pressable>
          <Pressable
            onPress={() => void Linking.openURL(roomUrl)}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonLabel}>Open web game</Text>
          </Pressable>
        </View>

        <Text style={styles.note}>
          Native board and rack gameplay will be added next. This first mobile
          slice establishes shared auth, rooms, and navigation.
        </Text>

        {room.isOwner ? (
          <Pressable
            disabled={pending}
            onPress={onDelete}
            style={styles.deleteButton}
          >
            <Text style={styles.deleteButtonLabel}>Delete room</Text>
          </Pressable>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    gap: 14,
    padding: 28,
    backgroundColor: colors.background,
  },
  content: {
    gap: 18,
    padding: 20,
    paddingBottom: 44,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badge: {
    borderRadius: 99,
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeLabel: {
    color: colors.accentText,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "700",
  },
  body: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 23,
  },
  playerList: {
    gap: 10,
  },
  playerCard: {
    gap: 5,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.panel,
    padding: 14,
  },
  playerName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  meta: {
    color: colors.muted,
    fontSize: 13,
  },
  panel: {
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.panel,
    padding: 16,
  },
  label: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 13,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: colors.accent,
    paddingHorizontal: 18,
  },
  primaryButtonLabel: {
    color: colors.accentText,
    fontSize: 16,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryButton: {
    minHeight: 46,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  secondaryButtonLabel: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: "600",
  },
  note: {
    color: colors.muted,
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 19,
  },
  deleteButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
  },
  deleteButtonLabel: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: "600",
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  disabled: {
    opacity: 0.5,
  },
});
