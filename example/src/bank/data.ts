/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { ImageSourcePropType } from 'react-native';
import { dune, leaf, mountains } from '../photos';

export type Payment = {
  name: string;
  about: string;
  date: string;
  amount: number;
};

// Made-up accounts and payments.
export const ACCOUNTS: {
  name: string;
  digits: string;
  balance: number;
  picture: ImageSourcePropType;
  payments: Payment[];
}[] = [
  {
    name: 'Everyday',
    digits: '4021',
    balance: 2846.2,
    picture: mountains,
    payments: [
      {
        name: 'Corner Bakery',
        about: 'Food',
        date: 'Today',
        amount: -6.4,
      },
      {
        name: 'City Transit',
        about: 'Travel',
        date: 'Today',
        amount: -2.75,
      },
      {
        name: 'Hana Oduya',
        about: 'Shared dinner',
        date: 'Yesterday',
        amount: 24,
      },
      {
        name: 'Field Market',
        about: 'Groceries',
        date: 'Dec 19',
        amount: -58.12,
      },
      {
        name: 'Northside Gym',
        about: 'Monthly',
        date: 'Dec 18',
        amount: -32,
      },
      {
        name: 'Studio pay',
        about: 'Income',
        date: 'Dec 15',
        amount: 1840,
      },
      {
        name: 'Paper & Pine',
        about: 'Books',
        date: 'Dec 14',
        amount: -19.9,
      },
      {
        name: 'Water',
        about: 'Home',
        date: 'Dec 12',
        amount: -41.3,
      },
      {
        name: 'Leo Marsh',
        about: 'Concert ticket',
        date: 'Dec 11',
        amount: -45,
      },
      {
        name: 'Corner Bakery',
        about: 'Food',
        date: 'Dec 9',
        amount: -8.1,
      },
      {
        name: 'Phone plan',
        about: 'Monthly',
        date: 'Dec 8',
        amount: -25,
      },
      {
        name: 'Field Market',
        about: 'Groceries',
        date: 'Dec 6',
        amount: -36.48,
      },
    ],
  },
  {
    name: 'Savings',
    digits: '7730',
    balance: 12400,
    picture: dune,
    payments: [
      {
        name: 'From Everyday',
        about: 'Every month',
        date: 'Dec 1',
        amount: 300,
      },
      {
        name: 'Interest',
        about: 'November',
        date: 'Nov 30',
        amount: 21.6,
      },
      {
        name: 'From Everyday',
        about: 'Every month',
        date: 'Nov 1',
        amount: 300,
      },
      {
        name: 'Interest',
        about: 'October',
        date: 'Oct 31',
        amount: 20.9,
      },
      {
        name: 'New bicycle',
        about: 'Goal reached',
        date: 'Oct 12',
        amount: -640,
      },
      {
        name: 'From Everyday',
        about: 'Every month',
        date: 'Oct 1',
        amount: 300,
      },
      {
        name: 'Interest',
        about: 'September',
        date: 'Sep 30',
        amount: 21.1,
      },
      {
        name: 'From Everyday',
        about: 'Every month',
        date: 'Sep 1',
        amount: 300,
      },
      {
        name: 'Interest',
        about: 'August',
        date: 'Aug 31',
        amount: 20.2,
      },
      {
        name: 'From Everyday',
        about: 'Every month',
        date: 'Aug 1',
        amount: 300,
      },
    ],
  },
  {
    name: 'Travel',
    digits: '1186',
    balance: 731.55,
    picture: leaf,
    payments: [
      {
        name: 'Harbour Hotel',
        about: '2 nights',
        date: 'Dec 5',
        amount: -212,
      },
      {
        name: 'Night train',
        about: 'Ticket',
        date: 'Dec 5',
        amount: -64.5,
      },
      {
        name: 'Museum of Light',
        about: 'Entry',
        date: 'Dec 4',
        amount: -14,
      },
      {
        name: 'From Everyday',
        about: 'Top up',
        date: 'Dec 3',
        amount: 500,
      },
      {
        name: 'Old Town Cafe',
        about: 'Food',
        date: 'Dec 3',
        amount: -11.2,
      },
      {
        name: 'Boat to the island',
        about: 'Ticket',
        date: 'Dec 2',
        amount: -28,
      },
      {
        name: 'Map shop',
        about: 'Gifts',
        date: 'Dec 2',
        amount: -9.75,
      },
      {
        name: 'From Everyday',
        about: 'Top up',
        date: 'Nov 28',
        amount: 400,
      },
      {
        name: 'Hill Hostel',
        about: '1 night',
        date: 'Nov 27',
        amount: -38,
      },
      {
        name: 'Bike hire',
        about: 'One day',
        date: 'Nov 26',
        amount: -16,
      },
    ],
  },
];

/** 1234.5 as "$1,234.50". */
export const money = (n: number) => {
  const [whole, cents] = Math.abs(n).toFixed(2).split('.');
  return `$${whole!.replace(/\B(?=(\d{3})+$)/g, ',')}.${cents}`;
};
