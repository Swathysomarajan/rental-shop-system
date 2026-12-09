import React, { useContext } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../context/AuthContext';

import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import NewRentalScreen from '../screens/NewRentalScreen';
import RentalsScreen from '../screens/RentalsScreen';
import ProductsScreen from '../screens/ProductsScreen';
import RentalDetailScreen from '../screens/RentalDetailScreen';
import ProductHistoryScreen from '../screens/ProductHistoryScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: '#0F766E' },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontSize: 19, fontWeight: '700' },
        tabBarActiveTintColor: '#0F766E',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700', paddingBottom: 4 },
        tabBarStyle: { height: 62, paddingTop: 6, backgroundColor: '#FFFFFF', borderTopColor: '#E2E8F0' },
        tabBarIcon: ({ color }) => {
          const icons = {
            Home: 'home',
            'New Rental': 'add-circle',
            Rentals: 'search',
            Products: 'cube',
          };
          return <Ionicons name={icons[route.name]} size={25} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} options={{ title: 'Rental Shop' }} />
      <Tab.Screen name="New Rental" component={NewRentalScreen} />
      <Tab.Screen name="Rentals" component={RentalsScreen} options={{ title: 'Rentals & Search' }} />
      <Tab.Screen name="Products" component={ProductsScreen} options={{ title: 'Stock / Items' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
        <ActivityIndicator size="large" color="#0F766E" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#0F766E' }, headerTintColor: '#FFFFFF' }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="RentalDetail" component={RentalDetailScreen} options={{ title: 'Rental Details' }} />
            <Stack.Screen name="ProductHistory" component={ProductHistoryScreen} options={{ title: 'Item History' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
