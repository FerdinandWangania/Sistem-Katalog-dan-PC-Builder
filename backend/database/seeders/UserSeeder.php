<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        User::truncate();

        // Superadmin pertama (PRD §4: dibuat lewat seeder)
        User::create([
            'name' => 'Super Admin',
            'email' => 'superadmin@pcstore.id',
            'username' => 'superadmin',
            'password' => Hash::make('super123!'),
            'phone' => '081200000000',
            'role' => 'superadmin',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        // Admin operasional
        User::create([
            'name' => 'Admin Operasional',
            'email' => 'admin@pcstore.id',
            'username' => 'admin',
            'password' => Hash::make('admin123!'),
            'phone' => '081200000001',
            'role' => 'admin',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        // Keuangan (baca operasional + laporan keuangan)
        User::create([
            'name' => 'Staff Keuangan',
            'email' => 'keuangan@pcstore.id',
            'username' => 'keuangan',
            'password' => Hash::make('keuangan123!'),
            'phone' => '081200000006',
            'role' => 'keuangan',
            'password_set' => true,
            'must_change_password' => false,
            'email_verified_at' => now(),
        ]);

        // Customers
        $customers = [
            ['name' => 'Budi Santoso',   'email' => 'budi@mail.com',   'username' => 'budi',   'phone' => '081200000002'],
            ['name' => 'Siti Rahayu',    'email' => 'siti@mail.com',   'username' => 'siti',   'phone' => '081200000003'],
            ['name' => 'Andi Pratama',   'email' => 'andi@mail.com',   'username' => 'andi',   'phone' => '081200000004'],
            ['name' => 'Dewi Kusuma',    'email' => 'dewi@mail.com',   'username' => 'dewi',   'phone' => '081200000005'],
        ];

        foreach ($customers as $cust) {
            User::create([
                'name' => $cust['name'],
                'email' => $cust['email'],
                'username' => $cust['username'],
                'password' => Hash::make('password123'),
                'phone' => $cust['phone'],
                'role' => 'customer',
                'password_set' => true,
                'must_change_password' => false,
                'email_verified_at' => now(),
            ]);
        }

        $this->command->info('✔ 1 superadmin + 1 admin + 1 keuangan + '.count($customers).' customer berhasil di-seed.');
    }
}
