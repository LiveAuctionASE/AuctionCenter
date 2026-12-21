import { useEffect, useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import * as api from './api';

export default function App() {
  const [user, setUser] = useState<api.User | null>(null);
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<api.User | null>) {
    setBusy(true);
    setMessage('');
    try {
      setUser(await action());
      setPassword('');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Restore the saved session when the app starts.
  useEffect(() => {
    void run(api.currentUser);
  }, []);

  const submit = () =>
    run(() =>
      isRegister ? api.register(name, email, password) : api.login(email, password),
    );

  if (user) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>Welcome, {user.name}</Text>
        <Text>{user.email}</Text>
        {!!message && <Text style={styles.error}>{message}</Text>}
        <Button
          title="Log out"
          disabled={busy}
          onPress={() => run(async () => { await api.logout(); return null; })}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{isRegister ? 'Create account' : 'Log in'}</Text>
      {isRegister && (
        <TextInput style={styles.input} placeholder="Name" value={name} onChangeText={setName} />
      )}
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {!!message && <Text style={styles.error}>{message}</Text>}
      <Button title={isRegister ? 'Register' : 'Log in'} disabled={busy} onPress={submit} />
      <Button
        title={isRegister ? 'I already have an account' : 'Create an account'}
        onPress={() => { setIsRegister(!isRegister); setMessage(''); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: 'bold' },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, color: '#000' },
  error: { color: '#b00020' },
});
