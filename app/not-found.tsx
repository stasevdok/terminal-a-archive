'use client';
import { Header, NotReady } from './ui/common';
import { base } from '../lib/model';
export default function Lost() {
  return (
    <>
      <Header
        active=""
        staff={false}
        query=""
        search={(q) => {
          if (q) location.href = base + '/#/catalog?search=' + encodeURIComponent(q);
        }}
        menu={<a href={base + '/#/staff'}>Вход для сотрудников</a>}
      />
      <NotReady />
    </>
  );
}
