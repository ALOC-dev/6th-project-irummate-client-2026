import { Component, type ReactNode } from 'react';
import type { NavigationType } from 'react-router';

import { historyIndex } from '../router/backAction';
import { captureLeavingPage, finishHandoff, keepLeavingPage } from './previousPage';

interface PageKeeperProps {
  locationKey: string;
  pathname: string;
  navigationType: `${NavigationType}`;
  children: ReactNode;
}

/**
 * 떠나는 화면을 밀어서 뒤로가기와 탭 전환에 쓰도록 넘긴다(previousPage).
 * DOM이 바뀌기 직전에 부르는 getSnapshotBeforeUpdate는 훅에 없어서 클래스로 쓴다.
 */
export class PageKeeper extends Component<PageKeeperProps> {
  private index = historyIndex();

  override getSnapshotBeforeUpdate(previous: PageKeeperProps): null {
    const { locationKey, pathname, navigationType } = this.props;
    if (previous.locationKey === locationKey) return null;
    captureLeavingPage(previous.pathname);
    // 새로 들어간 화면은 맨 위에서 시작한다. 앞 화면의 스크롤이 남으면 윗부분이 가려진 채 열린다.
    // 화면이 스스로 자리를 잡는 경우(이룸봇의 지난 대화, 탭의 보던 자리)를 덮지 않도록 그리기 전에 한다.
    if (previous.pathname !== pathname && navigationType !== 'POP') window.scrollTo(0, 0);
    return null;
  }

  override componentDidUpdate(previous: PageKeeperProps): void {
    if (previous.locationKey === this.props.locationKey) return;
    const from = this.index;
    this.index = historyIndex();
    keepLeavingPage(from, this.index);
    finishHandoff();
  }

  override render(): ReactNode {
    return this.props.children;
  }
}
