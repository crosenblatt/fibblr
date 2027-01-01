import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { Difficulty } from "../../src/lib/game/bot";
import { Match } from "./src/Match";
import { PrivacyLink } from "./src/PrivacyLink";
import { colors, styles, Button, Tile } from "./src/ui";

const levels = [
  ["easy", "Easy", "Learn the board at a gentle pace."],
  ["medium", "Medium", "Face a mix of solid moves."],
  ["hard", "Hard", "The bot always takes its best score."],
] as const;

export default function App() {
  const [level, select] = useState<Difficulty>("medium");
  const [coach, setCoach] = useState(true);
  const [playing, setPlaying] = useState(false);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {playing ? (
          <Match
            coach={coach}
            difficulty={level}
            exit={() => setPlaying(false)}
          />
        ) : (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              padding: 24,
              justifyContent: "space-evenly",
              gap: 24,
            }}
          >
            <View style={{ gap: 12 }}>
              <Text style={styles.label}>OFFLINE PRACTICE</Text>
              <Text style={[styles.title, { fontSize: 58, letterSpacing: -3 }]}>
                Fibblr
              </Text>
              <View style={[styles.row, { marginVertical: 10, gap: 6 }]}>
                {[1, 2, 3, 5, 8, 3].map((digit, i) => (
                  <Tile key={i} digit={digit} size={41} active={i === 5} />
                ))}
              </View>
              <Text style={styles.body}>
                Add the last two digits and keep the ones place. After 5 and 8
                comes 3.
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              <Text style={[styles.title, { fontSize: 23, marginBottom: 6 }]}>
                Choose your opponent
              </Text>
              {levels.map(([id, title, description]) => (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: level === id }}
                  onPress={() => select(id)}
                  style={[
                    styles.card,
                    {
                      borderWidth: 1.5,
                      borderColor: level === id ? colors.gold : colors.edge,
                    },
                  ]}
                >
                  <View
                    style={[styles.row, { justifyContent: "space-between" }]}
                  >
                    <Text
                      style={{
                        color: colors.cream,
                        fontSize: 18,
                        fontWeight: "700",
                      }}
                    >
                      {title}
                    </Text>
                    <Text
                      style={{
                        color: level === id ? colors.gold : colors.muted,
                        fontSize: 18,
                      }}
                    >
                      {level === id ? "◉" : "○"}
                    </Text>
                  </View>
                  <Text style={styles.body}>{description}</Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.row, { justifyContent: "space-between" }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    color: colors.cream,
                    fontSize: 18,
                    fontWeight: "700",
                  }}
                >
                  Coach feedback
                </Text>
                <Text style={styles.body}>
                  Compare each turn with the highest-scoring play.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Coach feedback"
                value={coach}
                onValueChange={setCoach}
                trackColor={{ true: colors.tileGold }}
              />
            </View>
            <View style={{ gap: 4 }}>
              <Button
                primary
                label="Start practice"
                onPress={() => setPlaying(true)}
              />
              <PrivacyLink />
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
