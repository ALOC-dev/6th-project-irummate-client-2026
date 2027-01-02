import { Component, type ReactNode } from 'react';

import { historyIndex } from '../router/backAction';
import { captureLeavingPage, finishHandoff, keepLeavingPage, type LeavingPage } from './previousPage';

interface PageKeeperProps {
  locationKey: string;
  children: ReactNode;
}

/**
 * 떠나는 화면을 밀어서 뒤로가기용으로 보관한다(previousPage).
 * DOM이 바뀌기 직전에 부르는 getSnapshotBeforeUpdate는 훅에 없어서 클래스로 쓴다.
 */
export class PageKeeper extends Component<PageKeeperProps> {
  private index = historyIndex();

  override getSnapshotBeforeUpdate(previous: PageKeeperProps): LeavingPage | null {
    return previous.locationKey === this.props.locationKey ? null : captureLeavingPage();
  }

  override componentDidUpdate(previous: PageKeeperProps, _state: unknown, leaving: LeavingPage | null): void {
    if (previous.locationKey === this.props.locationKey) return;
    const from = this.index;
    this.index = historyIndex();
    keepLeavingPage(from, this.index, leaving);
    finishHandoff();
  }

  override render(): ReactNode {
    return this.props.children;
  }
}
