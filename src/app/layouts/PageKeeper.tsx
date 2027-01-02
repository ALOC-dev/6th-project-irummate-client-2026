import { Component, type ReactNode } from 'react';

import { historyIndex } from '../router/backAction';
import { captureLeavingPage, finishHandoff, keepLeavingPage } from './previousPage';

interface PageKeeperProps {
  locationKey: string;
  pathname: string;
  children: ReactNode;
}

/**
 * 떠나는 화면을 밀어서 뒤로가기와 탭 전환에 쓰도록 넘긴다(previousPage).
 * DOM이 바뀌기 직전에 부르는 getSnapshotBeforeUpdate는 훅에 없어서 클래스로 쓴다.
 */
export class PageKeeper extends Component<PageKeeperProps> {
  private index = historyIndex();

  override getSnapshotBeforeUpdate(previous: PageKeeperProps): null {
    if (previous.locationKey !== this.props.locationKey) captureLeavingPage(previous.pathname);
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
