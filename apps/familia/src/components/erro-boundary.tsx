// Se uma tela quebrar, mostra "Algo deu errado" com "Tentar de novo" em vez da tela branca.
import { Component, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Botao, cores } from '@/components/ui';
import { fontes } from '@/lib/tema';

export class ErroBoundary extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false };

  static getDerivedStateFromError() {
    return { erro: true };
  }

  componentDidCatch(erro: unknown) {
    console.error('Erro na tela:', erro);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24, backgroundColor: cores.fundo }}>
        <Text style={{ fontFamily: fontes.destaque, fontSize: 24, color: cores.texto, textAlign: 'center' }}>Algo deu errado</Text>
        <Botao titulo="Tentar de novo" onPress={() => this.setState({ erro: false })} />
      </View>
    );
  }
}
