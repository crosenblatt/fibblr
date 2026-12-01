import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../../convex/_generated/api";
import { colors } from "../src/theme";

export default function RoomsScreen() {
  const currentUser = useQuery(api.users.current);
  const rooms = useQuery(api.rooms.listMine);
  const createRoom = useMutation(api.rooms.createRoom);
  const deleteRoom = useMutation(api.rooms.deleteRoom);
  const { signOut } = useAuthActions();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const playerName = name || currentUser?.name || "";
  const atLimit = rooms !== undefined && rooms.length >= 10;

  async function onCreate() {
    if (!playerName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { code } = await createRoom({ name: playerName });
      router.push({ pathname: "/room/[code]", params: { code } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create room.");
    } finally {
      setCreating(false);
    }
  }

  function confirmDelete(code: string) {
    Alert.alert(
      "Delete room?",
      "This permanently deletes the game and chat for both players.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteRoom({ code }).catch((cause) => {
              setError(
                cause instanceof Error ? cause.message : "Could not delete room.",
              );
            });
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <FlatList
        data={rooms ?? []}
        keyExtractor={(room) => room.code}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.accountRow}>
              <View style={styles.accountCopy}>
                <Text style={styles.eyebrow}>SIGNED IN</Text>
                <Text numberOfLines={1} style={styles.accountName}>
                  {currentUser?.name ?? "Player"}
                </Text>
              </View>
              <Pressable onPress={() => void signOut()} style={styles.textButton}>
                <Text style={styles.textButtonLabel}>Sign out</Text>
              </Pressable>
            </View>

            <Text style={styles.title}>Your rooms</Text>
            <Text style={styles.subtitle}>
              Create or revisit the same persistent rooms you use on the web.
            </Text>

            <View style={styles.createCard}>
              <Text style={styles.label}>Player name</Text>
              <TextInput
                autoCapitalize="words"
                maxLength={24}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor="#7f8a84"
                style={styles.input}
                value={playerName}
              />
              <Pressable
                disabled={
                  creating ||
                  rooms === undefined ||
                  atLimit ||
                  !playerName.trim()
                }
                onPress={() => void onCreate()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.pressed,
                  (creating || atLimit) && styles.disabled,
                ]}
              >
                {creating ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <Text style={styles.primaryButtonLabel}>Create room</Text>
                )}
              </Pressable>
              <Text style={styles.limitText}>
                {rooms?.length ?? 0}/10 room memberships
              </Text>
              {atLimit ? (
                <Text style={styles.warning}>
                  Delete an owned room before creating or joining another.
                </Text>
              ) : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>

            <Text style={styles.sectionTitle}>Rooms</Text>
          </View>
        }
        ListEmptyComponent={
          rooms === undefined ? (
            <ActivityIndicator color={colors.accent} style={styles.loader} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No rooms yet</Text>
              <Text style={styles.emptyBody}>
                Create a room above or open an invite from a friend.
              </Text>
            </View>
          )
        }
        renderItem={({ item: room }) => (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/room/[code]", params: { code: room.code } })
            }
            style={({ pressed }) => [
              styles.roomCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.roomCopy}>
              <View style={styles.roomTitleRow}>
                <Text numberOfLines={1} style={styles.roomTitle}>
                  {room.players.length > 1
                    ? room.players.join(" vs ")
                    : "Waiting for opponent"}
                </Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeLabel}>
                    {room.isOwner ? "Owner" : "Joined"}
                  </Text>
                </View>
              </View>
              <Text style={styles.roomMeta}>
                {room.status.toUpperCase()} ·{" "}
                {new Date(room.lastActivityAt).toLocaleDateString()}
              </Text>
            </View>
            {room.isOwner ? (
              <Pressable
                hitSlop={10}
                onPress={(event) => {
                  event.stopPropagation();
                  confirmDelete(room.code);
                }}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteLabel}>Delete</Text>
              </Pressable>
            ) : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 12,
  },
  header: {
    gap: 14,
    marginBottom: 4,
  },
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  accountCopy: {
    minWidth: 0,
    flex: 1,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  accountName: {
    color: colors.muted,
    fontSize: 15,
    marginTop: 2,
  },
  title: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "700",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 23,
  },
  createCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.panel,
    padding: 16,
    marginTop: 6,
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
  },
  primaryButtonLabel: {
    color: colors.accentText,
    fontSize: 16,
    fontWeight: "700",
  },
  textButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  textButtonLabel: {
    color: colors.accent,
    fontSize: 14,
  },
  limitText: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "right",
  },
  warning: {
    color: "#fde68a",
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    marginTop: 12,
  },
  roomCard: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.panel,
    padding: 14,
  },
  roomCopy: {
    minWidth: 0,
    flex: 1,
    gap: 7,
  },
  roomTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  roomTitle: {
    minWidth: 0,
    flexShrink: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  roomMeta: {
    color: colors.muted,
    fontSize: 12,
  },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeLabel: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  deleteButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  deleteLabel: {
    color: colors.danger,
    fontSize: 13,
  },
  empty: {
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: 10,
    padding: 30,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "600",
  },
  emptyBody: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    textAlign: "center",
  },
  loader: {
    marginTop: 30,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
});
