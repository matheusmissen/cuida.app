// Suporte: o contato da equipe do Cuida (só por e-mail) e o lembrete de que o Cuida não é serviço de emergência.
import { EMAIL_SUPORTE, linkDeSuporte } from '@cuida/cliente';
import { BotaoPrincipal, Cartao, cores, espacos, fontes, IconeVoltar, tamanhos } from '@cuida/visual';
import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const T = tamanhos.familia;

export default function Suporte() {
  const escrever = () => Linking.openURL(linkDeSuporte()).catch(() => {});
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <ScrollView contentContainerStyle={estilos.tela}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/ajustes'))}
          style={({ pressed }) => [estilos.voltar, pressed && { opacity: 0.8 }]}
        >
          <IconeVoltar tamanho={20} cor={cores.texto} />
          <Text style={estilos.textoVoltar}>Voltar</Text>
        </Pressable>

        <Text style={estilos.titulo} accessibilityRole="header">
          Suporte
        </Text>

        <Cartao style={{ gap: 12 }}>
          <Text style={estilos.texto}>
            Fale com a equipe do Cuida:{' '}
            <Text style={estilos.link} accessibilityRole="link" onPress={escrever}>
              {EMAIL_SUPORTE}
            </Text>
          </Text>
          <Text style={estilos.suave}>Respondemos em até 1 dia útil.</Text>
          <BotaoPrincipal tamanho="familia" rotulo="Escrever e-mail" onPress={escrever} />
        </Cartao>

        <Cartao style={estilos.emergencia}>
          <Text style={estilos.textoEmergencia} accessibilityRole="alert">
            O Cuida não é um serviço de emergência. Em emergência, ligue para o SAMU (192).
          </Text>
        </Cartao>
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { padding: espacos.lateral, paddingTop: 24, paddingBottom: 40, gap: espacos.bloco, maxWidth: 640, width: '100%', alignSelf: 'center' },
  voltar: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingLeft: 12,
    paddingRight: 18,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoVoltar: { fontFamily: fontes.textoNegrito, fontSize: T.texto, color: cores.texto },
  titulo: { fontFamily: fontes.titulo, fontSize: T.titulo, lineHeight: T.titulo * 1.2, color: cores.texto },
  texto: { fontFamily: fontes.texto, fontSize: T.texto, lineHeight: 23, color: cores.texto },
  link: { fontFamily: fontes.textoNegrito, color: cores.primariaEscura, textDecorationLine: 'underline' },
  suave: { fontFamily: fontes.texto, fontSize: T.texto, lineHeight: 23, color: cores.textoSuave },
  emergencia: { backgroundColor: cores.alertaFundo, borderColor: cores.alertaBorda },
  textoEmergencia: { fontFamily: fontes.textoNegrito, fontSize: T.texto, lineHeight: 23, color: cores.alertaTexto },
});
