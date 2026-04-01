import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, ImageBackground, Alert } from 'react-native';
import * as SQLite from 'expo-sqlite';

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
  const salvarPerfilCarro = async () => {
    if (!marca || !modelo || !ano || !km) {
      Alert.alert("Atenção", "Por favor, preencha todos os dados do veiculo.");
      return;
    }

    try {
      await db.runAsync(
        'UPDATE usuarios SET marca = ?, modelo = ?, ano = ?, km = ? WHERE email = ?',
        [marca, modelo, ano, km, email]
      );
      Alert.alert("Sucesso", "Perfil do veiculo configurado!");

    } catch (error) {
      console.log("Erro ao salvar perfil do carro:", error);
      Alert.alert("Erro", "Não foi possivel salvar os dados.");
    }
  };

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

          CREATE TABLE IF NOT EXISTS status_tanque (
          id INTEGER PRIMARY KEY,
          usuario_email TEXT,
          litros_gasolina REAL,
          litros_alcool REAL,
          km_ultimo_abastecimento INTEGER
          );
        `);
        console.log("Tabela de usuario pronta!");
      } catch (error) {
        console.log("Erro ao criar tabela:", error);
      }
    };
    setup();

    const timer = setTimeout(() => {
      setCarregando(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  // Login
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
        // AJUSTE: Preenche os dados do carro para o Dashboard não ficar vazio
        setMarca(usuario.marca || '');
        setModelo(usuario.modelo || '');
        setAno(usuario.ano || '');
        setKm(usuario.km || '');

        Alert.alert("Sucesso", "Bem-vindo!");

        if (usuario.marca) {
          setTela('dashboard');
        } else {
          setTela('perfilCarro');
        }
      } else {
        Alert.alert("Erro", "E-mail ou senha não encontrados.");
      }
    } catch (error) {
      console.log("Erro no login:", error);
    }
  };

  // Registro
  const salvarNovoUsuario = async () => {
    if (!email || !senha) {
      Alert.alert("Erro", "E-mail e senha são obrigatorios!");
      return;
    }
    try {
      await db.runAsync(
        'INSERT INTO usuarios (email, senha, telefone) VALUES (?, ?, ?)',
        [email, senha, telefone]);

      Alert.alert("Sucesso", "Usuário registrado! Agora faça login.");

      setEmail('');
      setSenha('');
      setTelefone('');

      setTela('login');

    } catch (error) {
      console.log("Erro ao salvar", error);
      Alert.alert("Erro", "Não foi possivel cadastrar. Verifique se o email já existe");
    }
  };


  const chamarIAAnalise = async (litrosG, litrosA, kmCarro, anoCarro) => {
    // 1. A IA recebe os dados "crus"
    console.log("IA Processando dados do veículo...");

    // 2. Base de Conhecimento da IA (Simulação de LLM)
    // A IA sabe que motores flex antes de 2012 perdem mais compressão
    let fatorIA = 1.0;

    if (parseInt(anoCarro) < 2012) {
      fatorIA -= 0.08; // IA detectou tecnologia de injeção antiga
    }

    if (kmCarro > 150000) {
      fatorIA -= 0.12; // IA detectou alta probabilidade de carbonização
    }

    // 3. A IA calcula a "Densidade Energética" da mistura
    // Gasolina tem mais energia por litro que o Álcool
    const proporcaoAlcool = litrosA / (litrosG + litrosA || 1);

    // A IA ajusta: quanto mais álcool em motor velho, menor a eficiência relativa
    if (proporcaoAlcool > 0.7 && parseInt(anoCarro) < 2010) {
      fatorIA -= 0.05;
    }

    return fatorIA;
  };

const consultarIAAutomotiva = async (g, a, kmCarro, marcaCarro, modeloCarro, anoCarro) => {
    const API_KEY = "AIzaSyBMM5QhOBhwk_zFHFS59d2R8_J9NWIILGQ";
    
    // URL ATUALIZADA PARA O GEMINI 3 FLASH PREVIEW
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${API_KEY}`;

    const promptText = `Atue como engenheiro mecanico. Carro: ${marcaCarro} ${modeloCarro} ${anoCarro}, KM: ${kmCarro}. 
    Combustivel: ${g}L gasolina e ${a}L alcool. 
    Calcule a autonomia total em KM. Responda apenas o numero.`;

    try {
      setAutonomiaIA("..."); 
      
      const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }]
        })
      });

      const data = await resposta.json();

      console.log("Resposta do Gemini 3:", JSON.stringify(data));

      if (data && data.candidates && data.candidates[0].content) {
        const textoIA = data.candidates[0].content.parts[0].text;
        const kmEstimado = textoIA.replace(/\D/g, ""); 
        
        setAutonomiaIA(kmEstimado || "0");
        Alert.alert("GasAnalysis IA", `O Gemini 3 Flash estimou: ${kmEstimado} KM`);
      } else {
        // Se ainda der erro, o log vai nos dizer se o nome mudou um detalhe
        console.log("Erro Retornado:", data.error ? data.error.message : "Desconhecido");
        setAutonomiaIA("Erro");
      }

    } catch (error) {
      console.error("Erro na conexão:", error);
      Alert.alert("Erro", "Falha de conexão com o Gemini 3.");
    }
  };


  const registrarAbastecimento = async (novosLitrosAlcool, novosLitrosGasolina, kmAtual) => {
    // Convertendo inputs de texto para números para evitar erros de cálculo
    const litrosG = parseFloat(novosLitrosGasolina) || 0;
    const litrosA = parseFloat(novosLitrosAlcool) || 0;
    const kmNum = parseInt(kmAtual) || 0;

    // Simulação de Inteligência de Motor (Fatores de Correção)
    let eficienciaBase = 1.0;
    if (parseInt(ano) < 2012) eficienciaBase -= 0.05; // Motores antigos perdem 5%
    if (kmNum > 100000) eficienciaBase -= 0.07;      // Alta quilometragem perde 7%

    // Médias de rendimento (que a IA poderia ajustar conforme o modelo)
    const autonomiaGasolina = litrosG * 12 * eficienciaBase;
    const autonomiaAlcool = litrosA * 8.5 * eficienciaBase;

    const autonomiaTotal = autonomiaGasolina + autonomiaAlcool;

    try {
      // Atualiza o hodômetro no banco de dados
      await db.runAsync(
        'UPDATE usuarios SET km = ? WHERE email = ?',
        [kmAtual, email]
      );

      // ATUALIZA O ESTADO: Isso faz o número no meio do círculo mudar na hora!
      setAutonomiaIA(autonomiaTotal.toFixed(0));

      Alert.alert(
        "Análise da IA Concluída",
        `Baseado no seu ${marca} ${modelo} ${ano}, sua autonomia estimada é de ${autonomiaTotal.toFixed(0)} KM.`
      );
    } catch (e) {
      console.log("Erro no processamento da IA:", e);
    }
  };

  // 1. SPLASH
  if (carregando) {
    return (
      <ImageBackground source={require('./assets/fundo.png')} style={styles.containerSplash} resizeMode="cover">
        <Image source={require('./assets/logo.png')} style={styles.logo} />
      </ImageBackground>
    );
  }

  // 3. Tela do perfil do carro
  if (tela === 'perfilCarro') {
    return (
      <ImageBackground source={require('./assets/fundo.png')} style={styles.container} resizeMode="cover">
        <View style={styles.overlay}>
          <Text style={styles.tituloHeader}>Seu Veiculo</Text>

          <View style={styles.card}>
            <Text style={styles.label}>Dados do Carro</Text>

            <TextInput
              style={styles.input}
              placeholder="Marca (Ex: Fiat)"
              onChangeText={setMarca}
              value={marca}
            />

            <TextInput
              style={styles.input}
              placeholder="Modelo (Ex: Uno)"
              onChangeText={setModelo}
              value={modelo}
            />

            <TextInput
              style={styles.input}
              placeholder="Ano (Ex: 2015)"
              onChangeText={setAno}
              value={ano}
            />

            <TextInput
              style={styles.input}
              placeholder="KM Atual(Ex: Km)"
              onChangeText={setKm}
              value={km}
              keyboardType="numeric"
            />

            <TouchableOpacity style={styles.botao} onPress={salvarPerfilCarro}>
              <Text style={styles.botaoTexto}>Concluir Perfil</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.link} onPress={() => setTela('login')}>
              <Text style={styles.linkTexto}>Sair</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ImageBackground>
    )
  };

  // TELA 2: LOGIN OU REGISTRO
  if (tela === 'login' || tela === 'registro') {
    return (
      <ImageBackground source={require('./assets/fundo.png')} style={styles.container} resizeMode="cover">
        <View style={styles.overlay}>
          <Text style={styles.tituloHeader}>GasAnalysis</Text>

          <View style={styles.card}>
            <Text style={styles.label}>{tela === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}</Text>

            <TextInput
              style={styles.input}
              placeholder="E-mail"
              placeholderTextColor="#999"
              onChangeText={setEmail}
              value={email}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TextInput
              style={styles.input}
              placeholder="Senha"
              placeholderTextColor="#999"
              secureTextEntry={true}
              onChangeText={setSenha}
              value={senha}
            />

            {tela === 'registro' && (
              <TextInput
                style={styles.input}
                placeholder="Telefone (DDD + Número)"
                placeholderTextColor="#999"
                onChangeText={setTelefone}
                value={telefone}
                keyboardType="phone-pad"
              />
            )}

            {tela === 'login' ? (
              <>
                <TouchableOpacity style={styles.botao} onPress={realizarLogin}>
                  <Text style={styles.botaoTexto}>ENTRAR</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.link} onPress={() => setTela('registro')}>
                  <Text style={styles.linkTexto}>Não tem conta? Crie aqui</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity style={[styles.botao, { backgroundColor: '#002c0d' }]} onPress={salvarNovoUsuario}>
                  <Text style={styles.botaoTexto}>REGISTRAR</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.link} onPress={() => setTela('login')}>
                  <Text style={styles.linkTexto}>Já tenho conta. Voltar</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </ImageBackground>
    );
  }

  if (tela === 'dashboard') {
    return (
      <View style={styles.containerDashboard}>

        {/* PARTE DE CIMA: O PAINEL (Preto/Grafite estilo carro) */}
        {/* PARTE DE CIMA: O PAINEL INTERATIVO */}
        <View style={styles.painelSuperior}>
          <Text style={styles.textoPainelSub}>SIMULADOR DE MISTURA (IA)</Text>

          <View style={styles.painelCentral}>

            {/* Lado Esquerdo: Input Gasolina */}
            <View style={styles.indicadorLateral}>
              <Text style={styles.emoji}>⛽</Text>
              <TextInput
                style={styles.inputPainel}
                placeholder="0"
                placeholderTextColor="#666"
                keyboardType="decimal-pad" // Melhor para números com ponto no Android
                onChangeText={(val) => setLitrosGasolinaNoTanque(val.replace(',', '.'))} // Troca vírgula por ponto
                value={String(litrosGasolinaNoTanque)}
              />
              <Text style={styles.labelLateral}>LITROS GAS</Text>
            </View>

            {/* Centro: KM e Botão de Calcular */}
            <View style={styles.colunaCentral}>
              <View style={styles.circuloKM}>
                <Text style={styles.numeroKM}>{autonomiaIA}</Text>
                <Text style={styles.unidadeKM}>KM</Text>
              </View>

              {/* Botão de Calcular logo abaixo do Círculo */}
              <TouchableOpacity
                style={styles.botaoCalcularIA}
                onPress={() => consultarIAAutomotiva(
                  parseFloat(litrosGasolinaNoTanque) || 0,
                  parseFloat(litrosAlcoolNoTanque) || 0,
                  km, marca, modelo, ano
                )}
              >
                <Text style={styles.botaoCalcularTexto}>CONSULTAR GEMINI IA</Text>
              </TouchableOpacity>
            </View>

            {/* Lado Direito: Input Álcool */}
            <View style={styles.indicadorLateral}>
              <Text style={styles.emoji}>🌿</Text>
              <TextInput
                style={styles.inputPainel}
                placeholder="0"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
                onChangeText={(val) => setLitrosAlcoolNoTanque(val.replace(',', '.'))}
                value={String(litrosAlcoolNoTanque)}
              />
              <Text style={styles.labelLateral}>LITROS ALC</Text>
            </View>
          </View>

          <Text style={styles.textoIA}>A IA está analisando seu {modelo} {ano}...</Text>
        </View>

        {/* PARTE DE BAIXO: INTERAÇÃO (Fundo Branco/Cinza claro) */}
        <View style={styles.consoleInferior}>
          <View style={styles.infoCarro}>
            <Text style={styles.nomeCarro}>{marca} {modelo}</Text>
            <Text style={styles.kmCarro}>Hodômetro: {km} KM</Text>
          </View>

          <TouchableOpacity style={styles.botaoAcao} onPress={() => setTela('abastecer')}>
            <Text style={styles.botaoAcaoTexto}>⛽ NOVO ABASTECIMENTO</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.botaoAcao, { backgroundColor: '#2a52be', marginTop: 15 }]}>
            <Text style={styles.botaoAcaoTexto}>🤖 PERGUNTAR À IA</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkSair} onPress={() => setTela('login')}>
            <Text style={styles.linkSairTexto}>Sair da Conta</Text>
          </TouchableOpacity>
        </View>

      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerSplash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#34a253'
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  tituloHeader: {
    fontSize: 40,
    color: '#fff',
    fontWeight: 'bold',
    marginBottom: 80,
  },
  linkSair: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkSairTexto: {
    color: '#cc0000',
    fontWeight: 'bold',
  },
  card: {
    width: '100%',
    height: '60%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',

  },
  label: {
    fontSize: 20,
    color: '#333',
    marginBottom: 20,
    fontWeight: 'bold',
  },
  input: {
    width: '100%',
    height: 55,
    backgroundColor: '#f2f2f2',
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
    fontSize: 16,
  },
  botao: {
    width: '100%',
    backgroundColor: '#34a253',
    height: 55,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  botaoTexto: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  link: { marginTop: 20 },
  linkTexto: { color: '#34a253', fontWeight: '600' },
  tituloSplash: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
    marginTop: 10
  },
  logo: { width: 200, height: 200, resizeMode: 'contain' },

  containerDashboard: {
    flex: 1,
    backgroundColor: '#1a1a1a', // Fundo escuro geral
  },
  painelSuperior: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
    backgroundColor: '#222',
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    elevation: 15,
  },
  painelCentral: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    marginVertical: 20,
  },
  circuloKM: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 8,
    borderColor: '#34a253',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  numeroKM: {
    fontSize: 50,
    color: '#fff',
    fontWeight: 'bold',
  },
  unidadeKM: {
    color: '#34a253',
    fontWeight: 'bold',
  },
  indicadorLateral: {
    alignItems: 'center',
  },
  valorLateral: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  labelLateral: {
    color: '#666',
    fontSize: 12,
  },
  consoleInferior: {
    flex: 1.5,
    backgroundColor: '#f5f5f5',
    padding: 30,
    marginTop: -20,
    zIndex: -1,
  },
  infoCarro: {
    marginBottom: 30,
    alignItems: 'center',
  },
  nomeCarro: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  kmCarro: {
    color: '#888',
  },
  botaoAcao: {
    backgroundColor: '#34a253',
    padding: 18,
    borderRadius: 15,
    alignItems: 'center',
    elevation: 5,
  },
  botaoAcaoTexto: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  textoIA: {
    color: '#34a253',
    fontStyle: 'italic',
    marginBottom: 20,
  },
  inputPainel: {
    backgroundColor: '#1a1a1a',
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    width: 60,
    height: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#34a253',
    marginVertical: 5,
  },
  colunaCentral: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCalcularIA: {
    backgroundColor: '#34a253',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginTop: 10,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#fff',
  },
  botaoCalcularTexto: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },

});