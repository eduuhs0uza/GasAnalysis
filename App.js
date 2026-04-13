import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Image,
  ImageBackground, Alert, Keyboard, TouchableWithoutFeedback,
  KeyboardAvoidingView, Platform, ScrollView, Dimensions
} from 'react-native';
import * as SQLite from 'expo-sqlite';

// Configurações de Tela Responsiva
const { width, height } = Dimensions.get('window');
const isShortScreen = height < 700;

const db = SQLite.openDatabaseSync('gasanalysis.db');

export default function App() {
  const [carregando, setCarregando] = useState(true);
  const [tela, setTela] = useState('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [telefone, setTelefone] = useState('');
  const [litrosAlcoolNoTanque, setLitrosAlcoolNoTanque] = useState(0);
  const [litrosGasolinaNoTanque, setLitrosGasolinaNoTanque] = useState(0);
  const [autonomiaIA, setAutonomiaIA] = useState(0);
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [ano, setAno] = useState('');
  const [km, setKm] = useState('');

  useEffect(() => {
    const setup = async () => {
      try {
        await db.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL,
            senha TEXT NOT NULL,
            telefone TEXT,
            marca TEXT,
            modelo TEXT,
            ano TEXT,
            km TEXT
          );
        `);
      } catch (error) {
        console.log("Erro ao criar tabela:", error);
      }
    };
    setup();
    setTimeout(() => setCarregando(false), 3000);
  }, []);

  const realizarLogin = async () => {
    if (!email || !senha) {
      Alert.alert("Erro", "Preencha todos os campos!");
      return;
    }
    try {
      const usuario = await db.getFirstAsync(
        'SELECT * FROM usuarios WHERE email = ? AND senha = ?',
        [email, senha]
      );
      if (usuario) {
        setMarca(usuario.marca || '');
        setModelo(usuario.modelo || '');
        setAno(usuario.ano || '');
        setKm(usuario.km || '');
        usuario.marca ? setTela('dashboard') : setTela('perfilCarro');
      } else {
        Alert.alert("Erro", "E-mail ou senha inválidos.");
      }
    } catch (error) { console.log(error); }
  };

  const salvarNovoUsuario = async () => {
    try {
      await db.runAsync('INSERT INTO usuarios (email, senha, telefone) VALUES (?, ?, ?)', [email, senha, telefone]);
      Alert.alert("Sucesso", "Conta criada!");
      setTela('login');
    } catch (error) { Alert.alert("Erro", "E-mail já cadastrado."); }
  };

  const salvarPerfilCarro = async () => {
    try {
      await db.runAsync('UPDATE usuarios SET marca = ?, modelo = ?, ano = ?, km = ? WHERE email = ?', [marca, modelo, ano, km, email]);
      setTela('dashboard');
    } catch (error) { Alert.alert("Erro", "Falha ao salvar."); }
  };

  const consultarIAAutomotiva = async (g, a, kmCarro, marcaCarro, modeloCarro, anoCarro) => {
    const API_KEY = "";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${API_KEY}`;
    const promptText = `Engenheiro mecanico. Carro: ${marcaCarro} ${modeloCarro} ${anoCarro}, KM: ${kmCarro}. Mistura: ${g}L gasolina e ${a}L alcool. Responda APENAS o número total de KM estimado.`;

    try {
      setAutonomiaIA("...");
      const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] })
      });
      const data = await resposta.json();
      if (data.candidates) {
        const kmEstimado = data.candidates[0].content.parts[0].text.replace(/\D/g, "");
        setAutonomiaIA(kmEstimado || "0");
      }
    } catch (error) { setAutonomiaIA("Err"); }
  };

  // RENDERS
  if (carregando) {
    return (
      <View style={styles.containerSplash}>
        <Image source={require('./assets/logo.png')} style={styles.logo} />
      </View>
    );
  }

  if (tela === 'login' || tela === 'registro') {
    return (
      <ImageBackground source={require('./assets/fundo.png')} style={styles.container} resizeMode="cover">
        <View style={styles.overlay}>
          <Text style={styles.tituloHeader}>GasAnalysis</Text>
          <View style={styles.card}>
            <TextInput style={styles.input} placeholder="E-mail" onChangeText={setEmail} value={email} />
            <TextInput style={styles.input} placeholder="Senha" secureTextEntry onChangeText={setSenha} value={senha} />
            {tela === 'registro' && <TextInput style={styles.input} placeholder="Telefone" onChangeText={setTelefone} value={telefone} />}
            <TouchableOpacity style={styles.botao} onPress={tela === 'login' ? realizarLogin : salvarNovoUsuario}>
              <Text style={styles.botaoTexto}>{tela === 'login' ? 'ENTRAR' : 'CRIAR CONTA'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setTela(tela === 'login' ? 'registro' : 'login')}>
              <Text style={styles.linkTexto}>{tela === 'login' ? 'Criar uma conta' : 'Já tenho conta'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ImageBackground>
    );
  }

  if (tela === 'perfilCarro') {
    return (
      <View style={[styles.container, { backgroundColor: '#1a1a1a', justifyContent: 'center', padding: 20 }]}>
        <Text style={styles.label}>Dados do Veículo</Text>
        <TextInput style={styles.input} placeholder="Marca" onChangeText={setMarca} value={marca} />
        <TextInput style={styles.input} placeholder="Modelo" onChangeText={setModelo} value={modelo} />
        <TextInput style={styles.input} placeholder="Ano" onChangeText={setAno} value={ano} />
        <TextInput style={styles.input} placeholder="KM" onChangeText={setKm} value={km} keyboardType="numeric" />
        <TouchableOpacity style={styles.botao} onPress={salvarPerfilCarro}>
          <Text style={styles.botaoTexto}>SALVAR PERFIL</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (tela === 'dashboard') {
    const totalLitros = (parseFloat(litrosGasolinaNoTanque) || 0) + (parseFloat(litrosAlcoolNoTanque) || 0);
    const custoEstimado = ((parseFloat(litrosGasolinaNoTanque) || 0) * 5.8 + (parseFloat(litrosAlcoolNoTanque) || 0) * 3.9);

    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.containerDashboard}>
          <View style={styles.topoInfo}>
            <View style={styles.itemTopo}>
              <Text style={styles.labelTopo}>MOTOR</Text>
              <Text style={styles.valorTopo}>OTIMIZADO</Text>
            </View>
            <View style={styles.itemTopo}>
              <Text style={styles.labelTopo}>EFICIÊNCIA</Text>
              <Text style={styles.valorTopo}>{autonomiaIA > 0 ? "88%" : "0%"}</Text>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
            <View style={styles.painelSuperior}>
              <View style={styles.painelCentral}>
                <View style={styles.indicadorLateral}>
                  <Text style={styles.emoji}>⛽</Text>
                  <TextInput style={styles.inputPainel} keyboardType="decimal-pad" onChangeText={v => setLitrosGasolinaNoTanque(v)} />
                  <Text style={styles.labelLateral}>GAS</Text>
                </View>
                <View style={styles.colunaCentral}>
                  <View style={styles.circuloKM}>
                    <Text style={styles.numeroKM}>{autonomiaIA}</Text>
                    <Text style={styles.unidadeKM}>KM</Text>
                  </View>
                  <TouchableOpacity style={styles.botaoCalcularIA} onPress={() => consultarIAAutomotiva(litrosGasolinaNoTanque, litrosAlcoolNoTanque, km, marca, modelo, ano)}>
                    <Text style={styles.botaoCalcularTexto}>CALCULAR</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.indicadorLateral}>
                  <Text style={styles.emoji}>🌿</Text>
                  <TextInput style={styles.inputPainel} keyboardType="decimal-pad" onChangeText={v => setLitrosAlcoolNoTanque(v)} />
                  <Text style={styles.labelLateral}>ALC</Text>
                </View>
              </View>
            </View>

            <View style={styles.consoleInferior}>
              <Text style={styles.sessaoTitulo}>PERFORMANCE REAL</Text>
              <View style={styles.linhaInfoReal}>
                <Text style={styles.labelReal}>MISTURA</Text>
                <Text style={styles.valorReal}>{totalLitros > 0 ? `${((litrosGasolinaNoTanque / totalLitros) * 100).toFixed(0)}%G / ${((litrosAlcoolNoTanque / totalLitros) * 100).toFixed(0)}%A` : "0/0"}</Text>
              </View>
              <View style={styles.linhaInfoReal}>
                <Text style={styles.labelReal}>CUSTO TOTAL</Text>
                <Text style={styles.valorReal}>R$ {custoEstimado.toFixed(2)}</Text>
              </View>
              <View style={styles.cardInfoGrande}>
                <Text style={styles.tituloCard}>EFICIÊNCIA IA</Text>
                <View style={styles.barraProgressoFundo}>
                  <View style={[styles.barraProgressoVerde, { width: autonomiaIA > 0 ? '85%' : '0%' }]} />
                </View>
                <Text style={styles.subtextoCard}>Analise baseada no {modelo} {ano}.</Text>
              </View>
              <View style={styles.linhaCards}>
                <View style={styles.miniCard}><Text style={styles.miniEmoji}>🌡️</Text><Text style={styles.miniValor}>92°C</Text></View>
                <View style={styles.miniCard}><Text style={styles.miniEmoji}>⚙️</Text><Text style={styles.miniValor}>Bom</Text></View>
                <View style={styles.miniCard}><Text style={styles.miniEmoji}>🔋</Text><Text style={styles.miniValor}>13.8V</Text></View>
              </View>
            </View>
          </ScrollView>

          <View style={styles.navBar}>
            <TouchableOpacity style={styles.navItem} onPress={() => setTela('perfilCarro')}><Text style={styles.navEmoji}>⚙️</Text><Text style={styles.navText}>Config</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.navItem, styles.navItemActive]}><Text style={styles.navEmoji}>🏠</Text><Text style={[styles.navText, { color: '#fff' }]}>Início</Text></TouchableOpacity>
            <TouchableOpacity style={styles.navItem} onPress={() => Alert.alert("Mapa", "GPS Offline")}><Text style={styles.navEmoji}>📍</Text><Text style={styles.navText}>Mapa</Text></TouchableOpacity>
          </View>
        </View>
      </TouchableWithoutFeedback>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerSplash: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: '#34a253' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', alignItems: 'center' },
  tituloHeader: { fontSize: isShortScreen ? 28 : 32, color: '#fff', fontWeight: 'bold', marginBottom: isShortScreen ? 40 : 60 },
  logo: { width: 180, height: 180, resizeMode: 'contain' },
  card: { width: '100%', height: '65%', backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, alignItems: 'center' },
  label: { fontSize: 18, color: '#fff', marginBottom: 15, fontWeight: 'bold' },
  input: { width: '100%', height: 50, backgroundColor: '#f2f2f2', borderRadius: 12, paddingHorizontal: 15, marginBottom: 12, fontSize: 16 },
  botao: { width: '100%', backgroundColor: '#34a253', height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  linkTexto: { color: '#34a253', fontWeight: '600', marginTop: 15 },
  containerDashboard: { flex: 1, backgroundColor: '#1a1a1a' },
  topoInfo: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 25, paddingTop: Platform.OS === 'ios' ? 50 : (isShortScreen ? 25 : 35), backgroundColor: '#222', paddingBottom: 15 },
  labelTopo: { color: '#34a253', fontSize: 9, fontWeight: 'bold' },
  valorTopo: { color: '#fff', fontSize: 12 },
  painelSuperior: { paddingVertical: isShortScreen ? 12 : 25, alignItems: 'center', backgroundColor: '#222', borderBottomLeftRadius: 35, borderBottomRightRadius: 35 },
  textoPainelSub: { color: '#888', fontSize: 11, marginBottom: 10 },
  painelCentral: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', width: '100%' },
  circuloKM: { width: isShortScreen ? 100 : 130, height: isShortScreen ? 100 : 130, borderRadius: 65, borderWidth: 6, borderColor: '#34a253', justifyContent: 'center', alignItems: 'center', backgroundColor: '#111' },
  numeroKM: { fontSize: isShortScreen ? 35 : 42, color: '#fff', fontWeight: 'bold' },
  unidadeKM: { color: '#34a253', fontWeight: 'bold', fontSize: 12 },
  indicadorLateral: { alignItems: 'center', width: 70 },
  emoji: { fontSize: 20 },
  inputPainel: { backgroundColor: '#111', color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center', width: 55, height: 45, borderRadius: 10, borderWidth: 1, borderColor: '#34a253' },
  labelLateral: { color: '#666', fontSize: 9, marginTop: 5 },
  botaoCalcularIA: { backgroundColor: '#34a253', paddingVertical: 6, paddingHorizontal: 15, borderRadius: 20, marginTop: 10 },
  botaoCalcularTexto: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  consoleInferior: { flex: 1, padding: 20 },
  sessaoTitulo: { color: '#34a253', fontSize: 10, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  linhaInfoReal: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: isShortScreen ? 10 : 15, borderBottomWidth: 1, borderBottomColor: '#222' },
  labelReal: { color: '#888', fontSize: 11 },
  valorReal: { color: '#fff', fontSize: 13, fontWeight: '600' },
  cardInfoGrande: { backgroundColor: '#222', borderRadius: 15, padding: 15, marginVertical: 15, borderLeftWidth: 4, borderLeftColor: '#34a253' },
  tituloCard: { color: '#888', fontSize: 10, marginBottom: 5 },
  barraProgressoFundo: { height: 8, backgroundColor: '#333', borderRadius: 4, marginBottom: 8 },
  barraProgressoVerde: { height: '100%', backgroundColor: '#34a253', borderRadius: 4 },
  subtextoCard: { color: '#666', fontSize: 11 },
  linhaCards: { flexDirection: 'row', justifyContent: 'space-between' },
  miniCard: { backgroundColor: '#222', width: '31%', borderRadius: 12, padding: 10, alignItems: 'center' },
  miniEmoji: { fontSize: 16 },
  miniValor: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  navBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', height: isShortScreen ? 65 : 75, backgroundColor: '#1a1a1a', borderTopWidth: 1, borderTopColor: '#333', justifyContent: 'space-around', alignItems: 'center', paddingBottom: Platform.OS === 'ios' ? 20 : 5 },
  navItem: { alignItems: 'center', flex: 1 },
  navItemActive: { backgroundColor: '#34a253', borderRadius: 20, width: 60, height: 60, marginTop: -30, elevation: 8, borderWidth: 4, borderColor: '#1a1a1a', justifyContent: 'center' },
  navEmoji: { fontSize: 18 },
  navText: { color: '#666', fontSize: 10 },
});